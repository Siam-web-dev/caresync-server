import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { releaseExpiredReservations } from "../slots/slot.service.js";

export async function createAppointment(user, payload) {
  const db = getDb();
  await releaseExpiredReservations();

  const slotObjectId = toObjectId(payload.slotId, "slot ID");
  const symptoms = payload.symptoms.trim();

  // Atomic conditional slot lock (prevents concurrent double booking)
  const reservedSlot = await db.collection(COLLECTIONS.SLOTS).findOneAndUpdate(
    { _id: slotObjectId, status: "Available" },
    { $set: { status: "Reserved", updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!reservedSlot) {
    const exists = await db.collection(COLLECTIONS.SLOTS).findOne({ _id: slotObjectId });
    if (!exists) throw new ApiError(404, "Consultation slot not found.");
    throw new ApiError(409, "This slot is no longer available. Please select another time slot.");
  }

  const doctor = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .findOne({ _id: toObjectId(reservedSlot.doctorId, "doctor ID") });

  if (!doctor || doctor.verificationStatus !== "verified") {
    await db
      .collection(COLLECTIONS.SLOTS)
      .updateOne({ _id: slotObjectId }, { $set: { status: "Available", updatedAt: new Date() } });
    throw new ApiError(404, "Doctor is not available for booking.");
  }

  const now = new Date();
  const appointmentDoc = {
    patientId: user.id,
    patientName: user.name,
    patientEmail: user.email,
    doctorId: doctor._id.toString(),
    doctorUserId: doctor.userId,
    doctorName: doctor.fullName,
    doctorAvatar: doctor.avatar || "",
    departmentName: doctor.departmentName || "",
    doctorRegistrationNumber: doctor.registrationNumber || "",
    clinicName: doctor.clinicName || "",
    slotId: reservedSlot._id.toString(),
    appointmentDate: reservedSlot.date,
    startTime: reservedSlot.startTime,
    endTime: reservedSlot.endTime,
    consultationMode: payload.consultationMode || reservedSlot.consultationMode || "Online",
    consultationFee: Number(reservedSlot.consultationFee ?? doctor.consultationFee),
    symptoms,
    appointmentStatus: "Pending",
    paymentStatus: "pending",
    transactionId: "",
    stripeSessionId: "",
    attendance: "Unmarked",
    consultationNotes: "",
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await db.collection(COLLECTIONS.APPOINTMENTS).insertOne(appointmentDoc);
    return { ...appointmentDoc, _id: result.insertedId.toString() };
  } catch (err) {
    await db
      .collection(COLLECTIONS.SLOTS)
      .updateOne({ _id: slotObjectId }, { $set: { status: "Available", updatedAt: new Date() } });
    if (err?.code === 11000) {
      throw new ApiError(409, "Booking conflict: this slot has already been reserved by another patient.");
    }
    throw err;
  }
}

export async function listPatientAppointments(userId) {
  const db = getDb();
  await releaseExpiredReservations();
  const list = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .find({ patientId: userId })
    .sort({ createdAt: -1 })
    .toArray();
  return list.map((a) => ({ ...a, _id: a._id.toString() }));
}

export async function listOperatorAppointments(userId) {
  const db = getDb();
  await releaseExpiredReservations();
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ userId });
  if (!doctor) return [];
  const list = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .find({ doctorId: doctor._id.toString() })
    .sort({ appointmentDate: -1, startTime: 1 })
    .toArray();
  return list.map((a) => ({ ...a, _id: a._id.toString() }));
}

export async function listAllAppointmentsAdmin(status = "") {
  const db = getDb();
  const filter = {};
  if (status && status !== "all") filter.appointmentStatus = status;
  const list = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
  return list.map((a) => ({ ...a, _id: a._id.toString() }));
}

export async function getAppointmentDetails(id, user) {
  const db = getDb();
  const appointment = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .findOne({ _id: toObjectId(id, "appointment ID") });
  if (!appointment) throw new ApiError(404, "Appointment not found.");

  const isOwner =
    user.role === "admin" ||
    appointment.patientId === user.id ||
    appointment.doctorUserId === user.id;
  if (!isOwner) throw new ApiError(403, "You are not authorized to view this appointment.");

  const prescription = await db
    .collection(COLLECTIONS.PRESCRIPTIONS)
    .findOne({ appointmentId: appointment._id.toString() });

  return {
    appointment: { ...appointment, _id: appointment._id.toString() },
    prescription: prescription ? { ...prescription, _id: prescription._id.toString() } : null,
  };
}

export async function cancelAppointment(id, user, reason = "Cancelled by user") {
  const db = getDb();
  const objectId = toObjectId(id, "appointment ID");
  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOne({ _id: objectId });
  if (!appointment) throw new ApiError(404, "Appointment not found.");

  const isAuthorized =
    user.role === "admin" ||
    appointment.patientId === user.id ||
    appointment.doctorUserId === user.id;
  if (!isAuthorized) throw new ApiError(403, "You are not authorized to cancel this appointment.");
  if (["Completed", "Cancelled"].includes(appointment.appointmentStatus)) {
    throw new ApiError(409, `Appointment is already ${appointment.appointmentStatus.toLowerCase()}.`);
  }

  const now = new Date();
  const updated = await db.collection(COLLECTIONS.APPOINTMENTS).findOneAndUpdate(
    { _id: objectId },
    { $set: { appointmentStatus: "Cancelled", cancellationReason: reason, updatedAt: now } },
    { returnDocument: "after" }
  );

  if (appointment.slotId) {
    try {
      await db.collection(COLLECTIONS.SLOTS).updateOne(
        { _id: toObjectId(appointment.slotId, "slot ID") },
        { $set: { status: "Available", updatedAt: now } }
      );
    } catch {
      // ignore invalid legacy slot id
    }
  }

  return { ...updated, _id: updated._id.toString() };
}

export async function updateAppointmentStatus(id, user, payload) {
  const db = getDb();
  const objectId = toObjectId(id, "appointment ID");
  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOne({ _id: objectId });
  if (!appointment) throw new ApiError(404, "Appointment not found.");

  const isAuthorized = user.role === "admin" || appointment.doctorUserId === user.id;
  if (!isAuthorized) throw new ApiError(403, "Only the assigned doctor or admin can update status.");

  const update = { updatedAt: new Date() };
  const isPaid = String(appointment.paymentStatus || "").toLowerCase() === "paid";
  if (payload.appointmentStatus) {
    if (payload.appointmentStatus === "Confirmed" && !isPaid && user.role !== "admin") {
      throw new ApiError(409, "Unpaid appointments cannot be marked as Confirmed.");
    }
    update.appointmentStatus = payload.appointmentStatus;
  }
  if (payload.attendance) update.attendance = payload.attendance;
  if (payload.consultationNotes !== undefined) update.consultationNotes = payload.consultationNotes;

  const updated = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .findOneAndUpdate({ _id: objectId }, { $set: update }, { returnDocument: "after" });

  return { ...updated, _id: updated._id.toString() };
}
