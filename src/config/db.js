import { MongoClient } from "mongodb";
import { env } from "./env.js";

let client = null;
let database = null;

function resolveDbNameFromUri(uri) {
  try {
    const parsed = new URL(uri);
    const dbPath = parsed.pathname.replace(/^\//, "").trim();
    return dbPath || "caresync";
  } catch {
    return "caresync";
  }
}

export async function connectDb() {
  if (database) return database;

  if (!env.mongoUri) {
    throw new Error("MONGODB_URL is not configured.");
  }

  client = new MongoClient(env.mongoUri, {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
  });

  await client.connect();
  const dbName = resolveDbNameFromUri(env.mongoUri);
  database = client.db(dbName);
  await database.command({ ping: 1 });
  return database;
}

export function getDb() {
  if (!database) {
    throw new Error("Database not initialized. Call connectDb() first.");
  }
  return database;
}

export async function ensureIndexes() {
  const db = getDb();

  await Promise.all([
    // Doctor profiles
    db.collection(COLLECTIONS.DOCTOR_PROFILES).createIndex({ userId: 1 }, { unique: true }),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).createIndex({ verificationStatus: 1 }),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).createIndex({ departmentId: 1 }),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).createIndex({ location: 1 }),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).createIndex({ consultationFee: 1 }),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).createIndex({ rating: -1 }),

    // Departments & Clinics
    db.collection(COLLECTIONS.DEPARTMENTS).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.CLINICS).createIndex({ city: 1 }),

    // Slots — prevent duplicate exact start times per doctor
    db.collection(COLLECTIONS.SLOTS).createIndex(
      { doctorId: 1, date: 1, startTime: 1 },
      { unique: true }
    ),
    db.collection(COLLECTIONS.SLOTS).createIndex({ doctorId: 1, status: 1, date: 1 }),

    // Appointments — atomic guard: only one active (non-cancelled) booking per slot
    db.collection(COLLECTIONS.APPOINTMENTS).createIndex(
      { slotId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          appointmentStatus: { $in: ["Pending", "Confirmed", "In-Progress", "Completed"] },
        },
        name: "unique_active_slot_booking",
      }
    ),
    db.collection(COLLECTIONS.APPOINTMENTS).createIndex({ doctorId: 1, appointmentDate: -1 }),
    db.collection(COLLECTIONS.APPOINTMENTS).createIndex({ patientId: 1, appointmentDate: -1 }),
    db.collection(COLLECTIONS.APPOINTMENTS).createIndex({ appointmentStatus: 1 }),

    // Payments
    db.collection(COLLECTIONS.PAYMENTS).createIndex({ transactionId: 1 }, { unique: true }),
    db.collection(COLLECTIONS.PAYMENTS).createIndex(
      { stripeSessionId: 1 },
      {
        unique: true,
        partialFilterExpression: { stripeSessionId: { $type: "string", $gt: "" } },
        name: "unique_stripe_session_id",
      }
    ),
    db.collection(COLLECTIONS.PAYMENTS).createIndex({ appointmentId: 1 }),
    db.collection(COLLECTIONS.PAYMENTS).createIndex({ patientId: 1, createdAt: -1 }),
    db.collection(COLLECTIONS.PAYMENTS).createIndex({ paymentStatus: 1 }),

    // Webhook idempotency events
    db.collection(COLLECTIONS.WEBHOOK_EVENTS).createIndex({ eventId: 1 }, { unique: true }),

    // Prescriptions & Reviews
    db.collection(COLLECTIONS.PRESCRIPTIONS).createIndex({ appointmentId: 1 }, { unique: true }),
    db.collection(COLLECTIONS.REVIEWS).createIndex({ doctorId: 1, createdAt: -1 }),

    // Saved Doctors
    db.collection(COLLECTIONS.SAVED_DOCTORS).createIndex(
      { patientId: 1, doctorId: 1 },
      { unique: true }
    ),

    // Support Tickets
    db.collection(COLLECTIONS.SUPPORT_TICKETS).createIndex({ status: 1, createdAt: -1 }),
  ]);
}

export async function closeDb() {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}

export const COLLECTIONS = Object.freeze({
  USERS: "user", // Better Auth default user collection
  DOCTOR_PROFILES: "doctorProfiles",
  DEPARTMENTS: "departments",
  CLINICS: "clinics",
  SLOTS: "slots",
  APPOINTMENTS: "appointments",
  PAYMENTS: "payments",
  WEBHOOK_EVENTS: "webhookEvents",
  PRESCRIPTIONS: "prescriptions",
  REVIEWS: "reviews",
  SAVED_DOCTORS: "savedDoctors",
  SUPPORT_TICKETS: "supportTickets",
});
