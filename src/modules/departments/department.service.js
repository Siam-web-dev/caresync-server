import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

function toSlug(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function listDepartments() {
  const db = getDb();
  const [departments, counts] = await Promise.all([
    db.collection(COLLECTIONS.DEPARTMENTS).find().sort({ name: 1 }).toArray(),
    db
      .collection(COLLECTIONS.DOCTOR_PROFILES)
      .aggregate([
        { $match: { verificationStatus: "verified" } },
        { $group: { _id: "$departmentId", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  return departments.map((d) => ({
    ...d,
    _id: d._id.toString(),
    doctorCount: map.get(d._id.toString()) || 0,
  }));
}

export async function getDepartmentById(id) {
  const db = getDb();
  const dept = await db
    .collection(COLLECTIONS.DEPARTMENTS)
    .findOne({ _id: toObjectId(id, "department ID") });
  if (!dept) throw new ApiError(404, "Department not found.");
  const doctors = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .find({ departmentId: dept._id.toString(), verificationStatus: "verified" })
    .toArray();
  return {
    department: { ...dept, _id: dept._id.toString() },
    doctors: doctors.map((d) => ({ ...d, _id: d._id.toString() })),
  };
}

export async function createDepartment({ name, description, image, icon }) {
  const db = getDb();
  const now = new Date();
  const result = await db.collection(COLLECTIONS.DEPARTMENTS).insertOne({
    name: name.trim(),
    slug: toSlug(name),
    description: description.trim(),
    image: image || "",
    icon: icon || "Stethoscope",
    createdAt: now,
    updatedAt: now,
  });
  const created = await db.collection(COLLECTIONS.DEPARTMENTS).findOne({ _id: result.insertedId });
  return { ...created, _id: created._id.toString() };
}

export async function updateDepartment(id, payload) {
  const db = getDb();
  const objectId = toObjectId(id, "department ID");
  const update = { updatedAt: new Date() };
  if (payload.name) {
    update.name = payload.name.trim();
    update.slug = toSlug(payload.name);
  }
  if (payload.description) update.description = payload.description.trim();
  if (payload.image !== undefined) update.image = payload.image;
  if (payload.icon) update.icon = payload.icon;

  const updated = await db
    .collection(COLLECTIONS.DEPARTMENTS)
    .findOneAndUpdate({ _id: objectId }, { $set: update }, { returnDocument: "after" });
  if (!updated) throw new ApiError(404, "Department not found.");
  return { ...updated, _id: updated._id.toString() };
}

export async function deleteDepartment(id) {
  const db = getDb();
  const objectId = toObjectId(id, "department ID");
  const used = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .countDocuments({ departmentId: objectId.toString() });
  if (used > 0) {
    throw new ApiError(409, "Cannot delete department while doctors are assigned to it.");
  }
  const res = await db.collection(COLLECTIONS.DEPARTMENTS).deleteOne({ _id: objectId });
  if (!res.deletedCount) throw new ApiError(404, "Department not found.");
}
