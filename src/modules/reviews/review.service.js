import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

export async function addDoctorReview(doctorId, user, { appointmentId, rating, comment }) {
  const db = getDb();
  const doctorObjectId = toObjectId(doctorId, "doctor ID");
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ _id: doctorObjectId });
  if (!doctor) throw new ApiError(404, "Doctor not found.");

  const now = new Date();
  await db.collection(COLLECTIONS.REVIEWS).insertOne({
    doctorId: doctorObjectId.toString(),
    patientId: user.id,
    patientName: user.name,
    appointmentId: appointmentId || "",
    rating: Number(rating),
    comment: comment.trim(),
    createdAt: now,
  });

  const stats = await db
    .collection(COLLECTIONS.REVIEWS)
    .aggregate([
      { $match: { doctorId: doctorObjectId.toString() } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();

  await db.collection(COLLECTIONS.DOCTOR_PROFILES).updateOne(
    { _id: doctorObjectId },
    {
      $set: {
        rating: Number((stats[0]?.avg || 0).toFixed(1)),
        reviewCount: stats[0]?.count || 0,
        updatedAt: now,
      },
    }
  );
}

export async function listRecentReviews(limit = 6) {
  const db = getDb();
  const reviews = await db
    .collection(COLLECTIONS.REVIEWS)
    .find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return reviews.map((r) => ({ ...r, _id: r._id.toString() }));
}
