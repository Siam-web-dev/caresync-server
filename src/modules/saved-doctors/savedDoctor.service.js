import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { sanitizeDoctor } from "../doctors/doctor.service.js";

export async function listSavedDoctors(patientId) {
  const db = getDb();
  const saved = await db
    .collection(COLLECTIONS.SAVED_DOCTORS)
    .find({ patientId })
    .sort({ createdAt: -1 })
    .toArray();
  const ids = saved
    .map((s) => {
      try {
        return toObjectId(s.doctorId, "doctor ID");
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const doctors = ids.length
    ? await db
        .collection(COLLECTIONS.DOCTOR_PROFILES)
        .find({ _id: { $in: ids }, verificationStatus: "verified" })
        .toArray()
    : [];
  return doctors.map((d) => sanitizeDoctor(d, false));
}

export async function saveDoctor(patientId, doctorIdRaw) {
  const db = getDb();
  const doctorObjectId = toObjectId(doctorIdRaw, "doctor ID");
  const doctor = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .findOne({ _id: doctorObjectId, verificationStatus: "verified" });
  if (!doctor) throw new ApiError(404, "Verified doctor not found.");

  await db.collection(COLLECTIONS.SAVED_DOCTORS).updateOne(
    { patientId, doctorId: doctorObjectId.toString() },
    { $setOnInsert: { patientId, doctorId: doctorObjectId.toString(), createdAt: new Date() } },
    { upsert: true }
  );
}

export async function removeSavedDoctor(patientId, doctorIdRaw) {
  const db = getDb();
  const doctorId = toObjectId(doctorIdRaw, "doctor ID").toString();
  await db.collection(COLLECTIONS.SAVED_DOCTORS).deleteOne({ patientId, doctorId });
}
