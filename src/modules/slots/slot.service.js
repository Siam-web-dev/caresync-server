import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

const RESERVATION_TTL_MS = 15 * 60 * 1000;

export async function releaseExpiredReservations() {
  const db = getDb();
  const cutoff = new Date(Date.now() - RESERVATION_TTL_MS);
  const expired = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .find({
      appointmentStatus: "Pending",
      paymentStatus: { $in: ["unpaid", "pending", "Unpaid", "Pending"] },
      createdAt: { $lt: cutoff },
    })
    .project({ _id: 1, slotId: 1 })
    .toArray();

  if (!expired.length) return 0;

  const aptIds = expired.map((a) => a._id);
  const slotIds = expired.map((a) => a.slotId).filter(Boolean);
  const now = new Date();

  await db.collection(COLLECTIONS.APPOINTMENTS).updateMany(
    { _id: { $in: aptIds } },
    {
      $set: {
        appointmentStatus: "Cancelled",
        paymentStatus: "cancelled",
        cancellationReason: "Payment reservation expired",
        updatedAt: now,
      },
    }
  );

  await db.collection(COLLECTIONS.PAYMENTS).updateMany(
    { appointmentId: { $in: aptIds.map((id) => id.toString()) }, paymentStatus: { $in: ["pending", "Pending"] } },
    { $set: { paymentStatus: "cancelled", updatedAt: now } }
  );

  for (const sid of slotIds) {
    try {
      await db.collection(COLLECTIONS.SLOTS).updateOne(
        { _id: toObjectId(sid, "slot ID"), status: "Reserved" },
        { $set: { status: "Available", updatedAt: now } }
      );
    } catch {
      // ignore invalid slot ids
    }
  }
  return expired.length;
}

async function getOperatorDoctor(userId) {
  const db = getDb();
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ userId });
  if (!doctor) {
    throw new ApiError(400, "Please complete your doctor profile before managing consultation slots.");
  }
  return doctor;
}

export async function getAvailableSlotsByDoctor(doctorIdRaw, dateFilter = "") {
  const db = getDb();
  await releaseExpiredReservations();
  const doctorId = toObjectId(doctorIdRaw, "doctor ID").toString();
  const filter = { doctorId, status: "Available" };
  filter.date = dateFilter ? String(dateFilter) : { $gte: new Date().toISOString().slice(0, 10) };

  const slots = await db.collection(COLLECTIONS.SLOTS).find(filter).sort({ date: 1, startTime: 1 }).toArray();
  return slots.map((s) => ({ ...s, _id: s._id.toString() }));
}

export async function getSlotsByOperatorUser(userId) {
  const db = getDb();
  await releaseExpiredReservations();
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ userId });
  if (!doctor) return [];
  const slots = await db
    .collection(COLLECTIONS.SLOTS)
    .find({ doctorId: doctor._id.toString() })
    .sort({ date: 1, startTime: 1 })
    .toArray();
  return slots.map((s) => ({ ...s, _id: s._id.toString() }));
}

export async function createSlot(user, payload) {
  const db = getDb();
  const doctor = await getOperatorDoctor(user.id);
  const { date, startTime, endTime, consultationFee, consultationMode } = payload;

  const today = new Date().toISOString().slice(0, 10);
  if (date < today) throw new ApiError(400, "Slot date cannot be in the past.");

  const doctorId = doctor._id.toString();
  const overlapping = await db.collection(COLLECTIONS.SLOTS).findOne({
    doctorId,
    date,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  });
  if (overlapping) {
    throw new ApiError(
      409,
      `Schedule overlap detected with existing slot (${overlapping.startTime} - ${overlapping.endTime}).`
    );
  }

  const now = new Date();
  const doc = {
    doctorId,
    doctorName: doctor.fullName,
    clinicId: doctor.clinicId || "",
    clinicName: doctor.clinicName || "",
    date,
    startTime,
    endTime,
    consultationFee: Number(consultationFee),
    consultationMode,
    status: "Available",
    createdAt: now,
    updatedAt: now,
  };
  const result = await db.collection(COLLECTIONS.SLOTS).insertOne(doc);
  return { ...doc, _id: result.insertedId.toString() };
}

export async function updateSlot(user, slotIdRaw, payload) {
  const db = getDb();
  const doctor = await getOperatorDoctor(user.id);
  const slotId = toObjectId(slotIdRaw, "slot ID");

  const existing = await db.collection(COLLECTIONS.SLOTS).findOne({ _id: slotId });
  if (!existing) throw new ApiError(404, "Slot not found.");
  if (existing.doctorId !== doctor._id.toString() && user.role !== "admin") {
    throw new ApiError(403, "You can only update your own slots.");
  }
  if (existing.status === "Booked" || existing.status === "Reserved") {
    throw new ApiError(409, "Cannot modify a slot that is currently booked or reserved.");
  }

  const nextDate = payload.date || existing.date;
  const nextStart = payload.startTime || existing.startTime;
  const nextEnd = payload.endTime || existing.endTime;
  if (nextEnd <= nextStart) throw new ApiError(400, "End time must be after start time.");

  const overlap = await db.collection(COLLECTIONS.SLOTS).findOne({
    _id: { $ne: slotId },
    doctorId: existing.doctorId,
    date: nextDate,
    startTime: { $lt: nextEnd },
    endTime: { $gt: nextStart },
  });
  if (overlap) {
    throw new ApiError(409, `Schedule overlap detected with existing slot (${overlap.startTime} - ${overlap.endTime}).`);
  }

  const updated = await db.collection(COLLECTIONS.SLOTS).findOneAndUpdate(
    { _id: slotId },
    {
      $set: {
        date: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        consultationFee:
          payload.consultationFee !== undefined
            ? Number(payload.consultationFee)
            : existing.consultationFee,
        consultationMode: payload.consultationMode || existing.consultationMode,
        status: payload.status || existing.status,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );
  return { ...updated, _id: updated._id.toString() };
}

export async function deleteSlot(user, slotIdRaw) {
  const db = getDb();
  const doctor = await getOperatorDoctor(user.id);
  const slotId = toObjectId(slotIdRaw, "slot ID");
  const existing = await db.collection(COLLECTIONS.SLOTS).findOne({ _id: slotId });
  if (!existing) throw new ApiError(404, "Slot not found.");
  if (existing.doctorId !== doctor._id.toString() && user.role !== "admin") {
    throw new ApiError(403, "You can only delete your own slots.");
  }
  if (existing.status === "Booked" || existing.status === "Reserved") {
    throw new ApiError(409, "Booked or reserved slots cannot be deleted. Cancel the appointment first.");
  }
  await db.collection(COLLECTIONS.SLOTS).deleteOne({ _id: slotId });
}
