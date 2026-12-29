import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { isValidObjectId, toObjectId } from "../../utils/objectId.js";

export function sanitizeDoctor(doc, includePrivate = false) {
  if (!doc) return null;
  const base = {
    _id: doc._id.toString(),
    userId: doc.userId,
    fullName: doc.fullName,
    email: doc.email,
    avatar: doc.avatar || "",
    departmentId: doc.departmentId,
    departmentName: doc.departmentName || "",
    specialization: doc.specialization,
    qualifications: doc.qualifications,
    experienceYears: doc.experienceYears ?? 0,
    registrationNumber: doc.registrationNumber,
    clinicId: doc.clinicId || "",
    clinicName: doc.clinicName || "",
    location: doc.location,
    consultationFee: doc.consultationFee ?? 0,
    consultationModes: doc.consultationModes || ["Online"],
    biography: doc.biography || "",
    verificationStatus: doc.verificationStatus || "pending",
    rejectionReason: doc.rejectionReason || "",
    rating: Number(doc.rating || 0),
    reviewCount: Number(doc.reviewCount || 0),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
  if (includePrivate) {
    base.licenseDocumentUrl = doc.licenseDocumentUrl || "";
  }
  return base;
}

export async function listVerifiedDoctors(query = {}) {
  const db = getDb();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 9));
  const skip = (page - 1) * limit;

  const filter = { verificationStatus: "verified" };

  if (query.search) {
    const safeRegex = new RegExp(
      query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    filter.$or = [
      { fullName: safeRegex },
      { specialization: safeRegex },
      { departmentName: safeRegex },
      { location: safeRegex },
      { clinicName: safeRegex },
    ];
  }

  if (query.department && query.department !== "all") {
    if (isValidObjectId(query.department)) {
      filter.departmentId = query.department;
    } else {
      const escaped = query.department.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const dept = await db.collection(COLLECTIONS.DEPARTMENTS).findOne({
        $or: [
          { slug: query.department.toLowerCase() },
          { name: new RegExp(`^${escaped}$`, "i") },
        ],
      });
      if (dept) {
        filter.$and = [
          ...(filter.$and || []),
          { $or: [{ departmentId: dept._id.toString() }, { departmentName: dept.name }] },
        ];
      } else {
        filter.departmentName = new RegExp(escaped, "i");
      }
    }
  }

  if (query.location) {
    filter.location = new RegExp(
      query.location.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
  }

  if (query.minFee !== undefined || query.maxFee !== undefined) {
    filter.consultationFee = {};
    if (query.minFee !== undefined) filter.consultationFee.$gte = Number(query.minFee);
    if (query.maxFee !== undefined) filter.consultationFee.$lte = Number(query.maxFee);
  }

  if (query.minRating !== undefined) {
    filter.rating = { $gte: Number(query.minRating) };
  }

  if (query.minExperience !== undefined) {
    filter.experienceYears = { $gte: Number(query.minExperience) };
  }

  const sortMap = {
    popular: { reviewCount: -1, rating: -1 },
    rating: { rating: -1, reviewCount: -1 },
    fee_asc: { consultationFee: 1 },
    fee_desc: { consultationFee: -1 },
    experience: { experienceYears: -1 },
    newest: { createdAt: -1 },
  };
  const sort = sortMap[query.sort] || sortMap.popular;

  const col = db.collection(COLLECTIONS.DOCTOR_PROFILES);
  const [total, docs] = await Promise.all([
    col.countDocuments(filter),
    col.find(filter).sort(sort).skip(skip).limit(limit).toArray(),
  ]);

  return {
    doctors: docs.map((d) => sanitizeDoctor(d, false)),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getFeaturedDoctors() {
  const db = getDb();
  const docs = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .find({ verificationStatus: "verified" })
    .sort({ rating: -1, reviewCount: -1 })
    .limit(6)
    .toArray();
  return docs.map((d) => sanitizeDoctor(d, false));
}

export async function getDoctorDetails(id, viewer = null) {
  const db = getDb();
  const doctorId = toObjectId(id, "doctor ID");
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ _id: doctorId });
  if (!doctor) throw new ApiError(404, "Doctor not found.");

  const isPrivileged =
    viewer && (viewer.role === "admin" || viewer.id === doctor.userId);
  if (doctor.verificationStatus !== "verified" && !isPrivileged) {
    throw new ApiError(404, "Doctor profile is not publicly available.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const [slots, reviews] = await Promise.all([
    db
      .collection(COLLECTIONS.SLOTS)
      .find({
        doctorId: doctor._id.toString(),
        status: "Available",
        date: { $gte: today },
      })
      .sort({ date: 1, startTime: 1 })
      .limit(50)
      .toArray(),
    db
      .collection(COLLECTIONS.REVIEWS)
      .find({ doctorId: doctor._id.toString() })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray(),
  ]);

  return {
    doctor: sanitizeDoctor(doctor, Boolean(isPrivileged)),
    slots: slots.map((s) => ({ ...s, _id: s._id.toString() })),
    reviews: reviews.map((r) => ({ ...r, _id: r._id.toString() })),
  };
}

export async function getDoctorByUserId(userId) {
  const db = getDb();
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ userId });
  return sanitizeDoctor(doctor, true);
}

export async function upsertDoctorProfile(user, payload) {
  const db = getDb();
  let dept = null;
  if (isValidObjectId(payload.departmentId)) {
    dept = await db
      .collection(COLLECTIONS.DEPARTMENTS)
      .findOne({ _id: toObjectId(payload.departmentId, "department ID") });
  } else {
    dept = await db
      .collection(COLLECTIONS.DEPARTMENTS)
      .findOne({ slug: payload.departmentId.toLowerCase() });
  }
  if (!dept) throw new ApiError(400, "Selected department does not exist.");

  let clinicName = payload.clinicName || "";
  if (payload.clinicId && isValidObjectId(payload.clinicId)) {
    const clinic = await db
      .collection(COLLECTIONS.CLINICS)
      .findOne({ _id: toObjectId(payload.clinicId, "clinic ID") });
    if (clinic) clinicName = clinic.name;
  }

  const col = db.collection(COLLECTIONS.DOCTOR_PROFILES);
  const existing = await col.findOne({ userId: user.id });
  const now = new Date();

  const updateFields = {
    fullName: payload.fullName || user.name,
    email: user.email,
    avatar:
      payload.avatar !== undefined
        ? payload.avatar
        : existing?.avatar || user.image || "",
    departmentId: dept._id.toString(),
    departmentName: dept.name,
    specialization: payload.specialization,
    qualifications: payload.qualifications,
    experienceYears: payload.experienceYears,
    registrationNumber: payload.registrationNumber,
    clinicId: payload.clinicId || "",
    clinicName,
    location: payload.location,
    consultationFee: payload.consultationFee,
    consultationModes: payload.consultationModes,
    biography: payload.biography,
    licenseDocumentUrl:
      payload.licenseDocumentUrl !== undefined
        ? payload.licenseDocumentUrl
        : existing?.licenseDocumentUrl || "",
    updatedAt: now,
  };

  if (existing) {
    if (existing.verificationStatus === "rejected") {
      updateFields.verificationStatus = "pending";
      updateFields.rejectionReason = "";
    }
    await col.updateOne({ _id: existing._id }, { $set: updateFields });
    const updated = await col.findOne({ _id: existing._id });
    return { created: false, doctor: sanitizeDoctor(updated, true) };
  }

  const newDoc = {
    userId: user.id,
    ...updateFields,
    verificationStatus: "pending",
    rejectionReason: "",
    rating: 0,
    reviewCount: 0,
    createdAt: now,
  };
  const result = await col.insertOne(newDoc);
  const created = await col.findOne({ _id: result.insertedId });
  return { created: true, doctor: sanitizeDoctor(created, true) };
}

export async function listAllDoctorsAdmin(status = "") {
  const db = getDb();
  const normalized = String(status).trim().toLowerCase();
  const filter = {};
  if (["verified", "pending", "rejected", "suspended"].includes(normalized)) {
    filter.verificationStatus = normalized;
  }
  const doctors = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .find(filter)
    .sort({ createdAt: -1 })
    .toArray();
  return doctors.map((d) => sanitizeDoctor(d, true));
}

export async function updateDoctorVerification(id, { verificationStatus, rejectionReason }) {
  const db = getDb();
  const doctorId = toObjectId(id, "doctor ID");
  const updated = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOneAndUpdate(
    { _id: doctorId },
    {
      $set: {
        verificationStatus,
        rejectionReason: verificationStatus === "rejected" ? rejectionReason || "" : "",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw new ApiError(404, "Doctor profile not found.");
  return sanitizeDoctor(updated, true);
}

export async function getPublicStats() {
  const db = getDb();
  const [verifiedDoctors, consultations, patients, reviewsAgg] = await Promise.all([
    db.collection(COLLECTIONS.DOCTOR_PROFILES).countDocuments({ verificationStatus: "verified" }),
    db.collection(COLLECTIONS.APPOINTMENTS).countDocuments({
      appointmentStatus: { $in: ["Confirmed", "Completed"] },
    }),
    db.collection(COLLECTIONS.USERS).countDocuments({ role: "user" }),
    db
      .collection(COLLECTIONS.DOCTOR_PROFILES)
      .aggregate([
        { $match: { verificationStatus: "verified", reviewCount: { $gt: 0 } } },
        {
          $group: {
            _id: null,
            avgRating: { $avg: "$rating" },
            totalReviews: { $sum: "$reviewCount" },
          },
        },
      ])
      .toArray(),
  ]);

  return {
    verifiedDoctors,
    consultations,
    patients,
    averageRating: Number((reviewsAgg[0]?.avgRating || 0).toFixed(1)),
    totalReviews: reviewsAgg[0]?.totalReviews || 0,
  };
}
