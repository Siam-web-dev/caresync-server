import { getDb, COLLECTIONS } from "../../config/db.js";

export async function listClinics() {
  const db = getDb();
  const [clinics, counts] = await Promise.all([
    db.collection(COLLECTIONS.CLINICS).find().sort({ name: 1 }).toArray(),
    db
      .collection(COLLECTIONS.DOCTOR_PROFILES)
      .aggregate([
        { $match: { verificationStatus: "verified", clinicId: { $ne: "" } } },
        { $group: { _id: "$clinicId", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  return clinics.map((c) => ({
    ...c,
    _id: c._id.toString(),
    doctorCount: map.get(c._id.toString()) || 0,
  }));
}
