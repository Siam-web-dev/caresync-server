import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

export async function createSupportTicket(payload) {
  const db = getDb();
  const now = new Date();
  const res = await db.collection(COLLECTIONS.SUPPORT_TICKETS).insertOne({
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    subject: payload.subject.trim(),
    message: payload.message.trim(),
    status: "Open",
    resolutionNotes: "",
    createdAt: now,
    updatedAt: now,
  });
  return res.insertedId.toString();
}

export async function listSupportTickets() {
  const db = getDb();
  const list = await db
    .collection(COLLECTIONS.SUPPORT_TICKETS)
    .find()
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  return list.map((t) => ({ ...t, _id: t._id.toString() }));
}

export async function updateSupportTicket(id, { status, resolutionNotes }) {
  const db = getDb();
  const updated = await db
    .collection(COLLECTIONS.SUPPORT_TICKETS)
    .findOneAndUpdate(
      { _id: toObjectId(id, "ticket ID") },
      { $set: { status, resolutionNotes: resolutionNotes || "", updatedAt: new Date() } },
      { returnDocument: "after" }
    );
  if (!updated) throw new ApiError(404, "Support ticket not found.");
  return { ...updated, _id: updated._id.toString() };
}
