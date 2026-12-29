import { ObjectId } from "mongodb";
import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";

function findUserQuery(id) {
  if (ObjectId.isValid(id) && new ObjectId(id).toString() === id) {
    return { _id: new ObjectId(id) };
  }
  return { id };
}

export async function getUserProfile(user) {
  const db = getDb();
  const query = ObjectId.isValid(user.id)
    ? { _id: new ObjectId(user.id) }
    : { email: user.email };

  const found = await db.collection(COLLECTIONS.USERS).findOne(query, {
    projection: {
      name: 1,
      email: 1,
      role: 1,
      status: 1,
      image: 1,
      phone: 1,
      bio: 1,
      address: 1,
    },
  });

  return found ? { ...found, _id: found._id.toString() } : user;
}

export async function updateUserProfile(user, payload) {
  const db = getDb();
  const query = ObjectId.isValid(user.id)
    ? { _id: new ObjectId(user.id) }
    : { email: user.email };

  const update = { updatedAt: new Date() };
  if (payload.name !== undefined) update.name = payload.name.trim();
  if (payload.phone !== undefined) update.phone = payload.phone.trim();
  if (payload.bio !== undefined) update.bio = payload.bio.trim();
  if (payload.address !== undefined) update.address = payload.address.trim();
  if (payload.image !== undefined) update.image = payload.image.trim();

  const updated = await db
    .collection(COLLECTIONS.USERS)
    .findOneAndUpdate(query, { $set: update }, {
      returnDocument: "after",
      projection: {
        name: 1,
        email: 1,
        role: 1,
        status: 1,
        image: 1,
        phone: 1,
        bio: 1,
        address: 1,
      },
    });

  if (!updated) throw new ApiError(404, "User profile not found.");
  return { ...updated, _id: updated._id.toString() };
}

export async function listUsers({ search = "", role = "" } = {}) {
  const db = getDb();
  const filter = {};
  const trimmed = String(search).trim();
  const normalizedRole = String(role).trim().toLowerCase();

  if (trimmed) {
    const safe = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: safe }, { email: safe }];
  }
  if (["admin", "operator", "user"].includes(normalizedRole)) {
    filter.role = normalizedRole;
  }

  const users = await db
    .collection(COLLECTIONS.USERS)
    .find(filter)
    .project({ name: 1, email: 1, role: 1, status: 1, image: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();

  return users.map((u) => ({
    _id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role || "user",
    status: u.status || "active",
    image: u.image || "",
    createdAt: u.createdAt,
  }));
}

export async function changeUserRole(id, role) {
  const db = getDb();
  const updated = await db
    .collection(COLLECTIONS.USERS)
    .findOneAndUpdate(
      findUserQuery(id),
      { $set: { role, updatedAt: new Date() } },
      { returnDocument: "after", projection: { name: 1, email: 1, role: 1, status: 1 } }
    );
  if (!updated) throw new ApiError(404, "User not found.");
  return { ...updated, _id: updated._id.toString() };
}

export async function changeUserStatus(id, status, actorId) {
  const db = getDb();
  const target = await db.collection(COLLECTIONS.USERS).findOne(findUserQuery(id));
  if (!target) throw new ApiError(404, "User not found.");
  if (target._id.toString() === actorId && status === "suspended") {
    throw new ApiError(400, "You cannot suspend your own admin account.");
  }

  const updated = await db
    .collection(COLLECTIONS.USERS)
    .findOneAndUpdate(
      { _id: target._id },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: "after", projection: { name: 1, email: 1, role: 1, status: 1 } }
    );
  return { ...updated, _id: updated._id.toString() };
}
