import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

export async function issueOrUpdatePrescription(user, payload) {
  const db = getDb();
  const aptObjectId = toObjectId(payload.appointmentId, "appointment ID");
  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOne({ _id: aptObjectId });
  if (!appointment) throw new ApiError(404, "Appointment not found.");
  if (appointment.doctorUserId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "Only the assigned doctor can issue a prescription for this appointment.");
  }

  const now = new Date();
  const doc = {
    appointmentId: appointment._id.toString(),
    patientId: appointment.patientId,
    patientName: appointment.patientName,
    doctorId: appointment.doctorId,
    doctorUserId: appointment.doctorUserId,
    doctorName: appointment.doctorName,
    registrationNumber: appointment.doctorRegistrationNumber || "",
    departmentName: appointment.departmentName || "",
    diagnosis: payload.diagnosis.trim(),
    medicines: payload.medicines,
    advice: payload.advice || "",
    followUpDate: payload.followUpDate || "",
    prescribedAt: now,
    updatedAt: now,
  };

  const existing = await db
    .collection(COLLECTIONS.PRESCRIPTIONS)
    .findOne({ appointmentId: appointment._id.toString() });

  if (existing) {
    const updated = await db
      .collection(COLLECTIONS.PRESCRIPTIONS)
      .findOneAndUpdate(
        { _id: existing._id },
        { $set: { ...doc, prescribedAt: existing.prescribedAt } },
        { returnDocument: "after" }
      );
    return { updated: true, prescription: { ...updated, _id: updated._id.toString() } };
  }

  const res = await db.collection(COLLECTIONS.PRESCRIPTIONS).insertOne(doc);
  return { updated: false, prescription: { ...doc, _id: res.insertedId.toString() } };
}

export async function getPrescriptionByAppointment(appointmentId, user) {
  const db = getDb();
  const aptObjectId = toObjectId(appointmentId, "appointment ID");
  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOne({ _id: aptObjectId });
  if (!appointment) throw new ApiError(404, "Appointment not found.");

  const allowed =
    user.role === "admin" ||
    appointment.patientId === user.id ||
    appointment.doctorUserId === user.id;
  if (!allowed) throw new ApiError(403, "Not authorized to view this prescription.");

  const rx = await db
    .collection(COLLECTIONS.PRESCRIPTIONS)
    .findOne({ appointmentId: appointment._id.toString() });
  return rx ? { ...rx, _id: rx._id.toString() } : null;
}

export async function updatePrescription(id, user, payload) {
  const db = getDb();
  const objectId = toObjectId(id, "prescription ID");
  const existing = await db.collection(COLLECTIONS.PRESCRIPTIONS).findOne({ _id: objectId });
  if (!existing) throw new ApiError(404, "Prescription not found.");
  if (existing.doctorUserId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "Only the issuing doctor can edit this prescription.");
  }

  const update = { updatedAt: new Date() };
  if (payload.diagnosis) update.diagnosis = payload.diagnosis.trim();
  if (payload.medicines) update.medicines = payload.medicines;
  if (payload.advice !== undefined) update.advice = payload.advice;
  if (payload.followUpDate !== undefined) update.followUpDate = payload.followUpDate;

  const updated = await db
    .collection(COLLECTIONS.PRESCRIPTIONS)
    .findOneAndUpdate({ _id: objectId }, { $set: update }, { returnDocument: "after" });
  return { ...updated, _id: updated._id.toString() };
}

export async function listPatientPrescriptions(userId) {
  const db = getDb();
  const list = await db
    .collection(COLLECTIONS.PRESCRIPTIONS)
    .find({ patientId: userId })
    .sort({ prescribedAt: -1 })
    .toArray();
  return list.map((p) => ({ ...p, _id: p._id.toString() }));
}
