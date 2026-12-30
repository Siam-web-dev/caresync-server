import crypto from "crypto";
import { env, isStripeConfigured, isStripeWebhookConfigured } from "../../config/env.js";
import { getDb, COLLECTIONS } from "../../config/db.js";
import { getStripeClient } from "../../config/stripe.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

function generateTransactionId() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `CS-${stamp}-${rand}`;
}

function normalizeStatus(status) {
  return String(status || "pending").toLowerCase();
}

export async function createCheckoutSession(user, appointmentIdRaw) {
  const db = getDb();
  const appointmentId = toObjectId(appointmentIdRaw, "appointment ID");
  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOne({ _id: appointmentId });

  if (!appointment) {
    throw new ApiError(404, "Appointment not found.");
  }
  if (appointment.patientId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "You can only pay for your own appointments.");
  }
  if (normalizeStatus(appointment.paymentStatus) === "paid") {
    throw new ApiError(409, "This appointment has already been paid.");
  }
  if (appointment.appointmentStatus === "Cancelled") {
    throw new ApiError(409, "Cancelled appointments cannot be paid.");
  }

  // Server strictly determines payable amount — NEVER trust frontend prices.
  const amountBdt = Number(appointment.consultationFee);
  if (Number.isNaN(amountBdt) || amountBdt < 0) {
    throw new ApiError(400, "Invalid consultation fee.");
  }

  const unitAmountMinor = Math.round(amountBdt * 100);
  const now = new Date();

  // Check for existing pending payment record for this reservation to prevent duplicate records
  let payment = await db.collection(COLLECTIONS.PAYMENTS).findOne({
    appointmentId: appointment._id.toString(),
    paymentStatus: { $in: ["pending", "Pending"] },
  });

  if (!payment) {
    const transactionId = generateTransactionId();
    const doc = {
      appointmentId: appointment._id.toString(),
      patientId: appointment.patientId,
      patientName: appointment.patientName,
      patientEmail: appointment.patientEmail,
      doctorId: appointment.doctorId,
      doctorName: appointment.doctorName,
      transactionId,
      provider: "stripe",
      stripeSessionId: "",
      stripePaymentIntentId: "",
      amount: amountBdt,
      currency: "BDT",
      paymentStatus: "pending",
      createdAt: now,
      updatedAt: now,
      verifiedAt: null,
    };
    const inserted = await db.collection(COLLECTIONS.PAYMENTS).insertOne(doc);
    payment = { ...doc, _id: inserted.insertedId };
    await db.collection(COLLECTIONS.APPOINTMENTS).updateOne(
      { _id: appointment._id },
      { $set: { transactionId, paymentStatus: "pending", updatedAt: now } }
    );
  }

  const stripe = getStripeClient();
  if (!stripe || !isStripeConfigured()) {
    // Graceful response when credentials are not yet supplied — never simulates payment!
    return {
      configured: false,
      provider: "stripe",
      transactionId: payment.transactionId,
      appointmentId: appointment._id.toString(),
      amount: amountBdt,
      currency: "BDT",
      sessionId: null,
      checkoutUrl: null,
      message:
        "Stripe payment integration is ready, but STRIPE_SECRET_KEY is not configured yet. Add STRIPE_SECRET_KEY (and STRIPE_WEBHOOK_SECRET) in care-server/.env to activate live checkout.",
    };
  }

  // Reuse an already-open Stripe Checkout Session if still active
  if (payment.stripeSessionId) {
    try {
      const existingSession = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
      if (existingSession?.status === "open" && existingSession?.url) {
        return {
          configured: true,
          provider: "stripe",
          transactionId: payment.transactionId,
          appointmentId: appointment._id.toString(),
          amount: amountBdt,
          currency: "BDT",
          sessionId: existingSession.id,
          checkoutUrl: existingSession.url,
          reused: true,
        };
      }
    } catch {
      // Create a fresh session if previous session cannot be retrieved
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    customer_email: appointment.patientEmail || undefined,
    client_reference_id: appointment._id.toString(),
    line_items: [
      {
        price_data: {
          currency: "bdt",
          product_data: {
            name: `CareSync Consultation — ${appointment.doctorName}`,
            description: `${appointment.departmentName || "Specialist"} • ${appointment.appointmentDate} at ${appointment.startTime} (${appointment.consultationMode})`,
          },
          unit_amount: unitAmountMinor,
        },
        quantity: 1,
      },
    ],
    metadata: {
      appointmentId: appointment._id.toString(),
      transactionId: payment.transactionId,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
    },
    success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&tran_id=${encodeURIComponent(payment.transactionId)}`,
    cancel_url: `${env.clientUrl}/payment/cancel?tran_id=${encodeURIComponent(payment.transactionId)}&appointment_id=${encodeURIComponent(appointment._id.toString())}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60, // 30 minutes (Stripe minimum)
  });

  await db.collection(COLLECTIONS.PAYMENTS).updateOne(
    { _id: payment._id },
    { $set: { stripeSessionId: session.id, updatedAt: new Date() } }
  );
  await db.collection(COLLECTIONS.APPOINTMENTS).updateOne(
    { _id: appointment._id },
    { $set: { stripeSessionId: session.id, updatedAt: new Date() } }
  );

  return {
    configured: true,
    provider: "stripe",
    transactionId: payment.transactionId,
    appointmentId: appointment._id.toString(),
    amount: amountBdt,
    currency: "BDT",
    sessionId: session.id,
    checkoutUrl: session.url,
  };
}

/**
 * Shared idempotent state transition for a verified Stripe payment event.
 * Exported so unit/fixture tests can exercise payment status synchronization
 * independently of live Stripe credentials.
 */
export async function applyVerifiedPaymentSuccess({
  eventId,
  eventType = "checkout.session.completed",
  sessionId,
  transactionId,
  paymentIntentId = "",
  amountTotalMinor,
}) {
  const db = getDb();
  const now = new Date();

  // 1. Idempotency guard on webhookEvents collection
  if (eventId) {
    try {
      await db.collection(COLLECTIONS.WEBHOOK_EVENTS).insertOne({
        eventId,
        eventType,
        processedAt: now,
      });
    } catch (err) {
      if (err?.code === 11000) {
        return { duplicate: true, processed: false };
      }
      throw err;
    }
  }

  const query = sessionId
    ? { $or: [{ stripeSessionId: sessionId }, ...(transactionId ? [{ transactionId }] : [])] }
    : { transactionId };

  const payment = await db.collection(COLLECTIONS.PAYMENTS).findOne(query);
  if (!payment) {
    return { duplicate: false, processed: false, reason: "payment_not_found" };
  }

  if (normalizeStatus(payment.paymentStatus) === "paid") {
    return { duplicate: true, processed: false, paymentId: payment._id.toString() };
  }

  // Verify charged amount matches server-recorded fee (if supplied by Stripe)
  if (amountTotalMinor !== undefined && amountTotalMinor !== null) {
    const expectedMinor = Math.round(Number(payment.amount) * 100);
    if (Math.abs(Number(amountTotalMinor) - expectedMinor) > 1) {
      await db.collection(COLLECTIONS.PAYMENTS).updateOne(
        { _id: payment._id },
        { $set: { paymentStatus: "failed", failureReason: "amount_mismatch", updatedAt: now } }
      );
      return { duplicate: false, processed: false, reason: "amount_mismatch" };
    }
  }

  await db.collection(COLLECTIONS.PAYMENTS).updateOne(
    { _id: payment._id },
    {
      $set: {
        paymentStatus: "paid",
        stripeSessionId: sessionId || payment.stripeSessionId || "",
        stripePaymentIntentId: paymentIntentId || payment.stripePaymentIntentId || "",
        verifiedAt: now,
        updatedAt: now,
      },
    }
  );

  const aptId = toObjectId(payment.appointmentId, "appointment ID");
  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOneAndUpdate(
    { _id: aptId },
    {
      $set: {
        paymentStatus: "paid",
        appointmentStatus: "Confirmed",
        transactionId: payment.transactionId,
        stripeSessionId: sessionId || payment.stripeSessionId || "",
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  if (appointment?.slotId) {
    try {
      await db.collection(COLLECTIONS.SLOTS).updateOne(
        { _id: toObjectId(appointment.slotId, "slot ID") },
        { $set: { status: "Booked", updatedAt: now } }
      );
    } catch {
      // ignore invalid slot id
    }
  }

  return { duplicate: false, processed: true, transactionId: payment.transactionId };
}

export async function applyPaymentFailureOrCancellation({
  eventId,
  eventType,
  sessionId,
  transactionId,
  appointmentId,
  nextStatus = "cancelled",
  reason = "",
}) {
  const db = getDb();
  const now = new Date();
  const safeStatus = ["failed", "cancelled", "refunded"].includes(nextStatus)
    ? nextStatus
    : "cancelled";

  if (eventId) {
    try {
      await db.collection(COLLECTIONS.WEBHOOK_EVENTS).insertOne({
        eventId,
        eventType: eventType || `payment.${safeStatus}`,
        processedAt: now,
      });
    } catch (err) {
      if (err?.code === 11000) {
        return { duplicate: true, processed: false };
      }
      throw err;
    }
  }

  const orConditions = [];
  if (sessionId) orConditions.push({ stripeSessionId: sessionId });
  if (transactionId) orConditions.push({ transactionId });
  if (appointmentId) orConditions.push({ appointmentId });

  if (!orConditions.length) {
    return { duplicate: false, processed: false, reason: "missing_identifier" };
  }

  const payment = await db.collection(COLLECTIONS.PAYMENTS).findOne({ $or: orConditions });
  if (!payment) {
    return { duplicate: false, processed: false, reason: "payment_not_found" };
  }

  // Never downgrade an already paid payment unless explicitly refunded
  if (normalizeStatus(payment.paymentStatus) === "paid" && safeStatus !== "refunded") {
    return { duplicate: true, processed: false, reason: "already_paid" };
  }

  await db.collection(COLLECTIONS.PAYMENTS).updateOne(
    { _id: payment._id },
    {
      $set: {
        paymentStatus: safeStatus,
        ...(reason ? { failureReason: reason } : {}),
        updatedAt: now,
      },
    }
  );

  const aptObjectId = toObjectId(payment.appointmentId, "appointment ID");
  const aptUpdate =
    safeStatus === "refunded"
      ? { paymentStatus: "refunded", appointmentStatus: "Cancelled", updatedAt: now }
      : {
          paymentStatus: safeStatus,
          appointmentStatus: "Cancelled",
          cancellationReason: reason || `Payment ${safeStatus}`,
          updatedAt: now,
        };

  const appointment = await db.collection(COLLECTIONS.APPOINTMENTS).findOneAndUpdate(
    { _id: aptObjectId, ...(safeStatus !== "refunded" ? { paymentStatus: { $nin: ["paid", "Paid"] } } : {}) },
    { $set: aptUpdate },
    { returnDocument: "after" }
  );

  if (appointment?.slotId && safeStatus !== "refunded") {
    try {
      await db.collection(COLLECTIONS.SLOTS).updateOne(
        { _id: toObjectId(appointment.slotId, "slot ID"), status: "Reserved" },
        { $set: { status: "Available", updatedAt: now } }
      );
    } catch {
      // ignore
    }
  }

  return { duplicate: false, processed: true, status: safeStatus };
}

export async function handleStripeWebhookEvent(rawBody, signature) {
  const stripe = getStripeClient();
  if (!stripe || !isStripeWebhookConfigured()) {
    throw new ApiError(
      503,
      "Stripe webhook verification is not configured yet (missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET)."
    );
  }
  if (!signature) {
    throw new ApiError(400, "Missing stripe-signature header.");
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.stripe.webhookSecret);
  } catch (err) {
    throw new ApiError(400, `Webhook signature verification failed: ${err.message}`);
  }

  const obj = event.data?.object || {};
  switch (event.type) {
    case "checkout.session.completed":
      return applyVerifiedPaymentSuccess({
        eventId: event.id,
        eventType: event.type,
        sessionId: obj.id,
        transactionId: obj.metadata?.transactionId,
        paymentIntentId: typeof obj.payment_intent === "string" ? obj.payment_intent : "",
        amountTotalMinor: obj.amount_total,
      });

    case "checkout.session.expired":
      return applyPaymentFailureOrCancellation({
        eventId: event.id,
        eventType: event.type,
        sessionId: obj.id,
        transactionId: obj.metadata?.transactionId,
        appointmentId: obj.metadata?.appointmentId,
        nextStatus: "cancelled",
        reason: "Stripe Checkout session expired",
      });

    case "checkout.session.async_payment_failed":
      return applyPaymentFailureOrCancellation({
        eventId: event.id,
        eventType: event.type,
        sessionId: obj.id,
        transactionId: obj.metadata?.transactionId,
        appointmentId: obj.metadata?.appointmentId,
        nextStatus: "failed",
        reason: "Stripe asynchronous payment failed",
      });

    case "charge.refunded": {
      const db = getDb();
      const paymentIntentId = typeof obj.payment_intent === "string" ? obj.payment_intent : "";
      const payment = paymentIntentId
        ? await db.collection(COLLECTIONS.PAYMENTS).findOne({ stripePaymentIntentId: paymentIntentId })
        : null;
      if (!payment) return { duplicate: false, processed: false, reason: "payment_not_found" };
      return applyPaymentFailureOrCancellation({
        eventId: event.id,
        eventType: event.type,
        transactionId: payment.transactionId,
        appointmentId: payment.appointmentId,
        nextStatus: "refunded",
        reason: "Refund issued via Stripe",
      });
    }

    default:
      return { duplicate: false, processed: false, ignored: true, eventType: event.type };
  }
}

export async function cancelPendingReservation(user, { sessionId, transactionId, appointmentId }) {
  const db = getDb();
  const orConditions = [];
  if (sessionId) orConditions.push({ stripeSessionId: sessionId });
  if (transactionId) orConditions.push({ transactionId });
  if (appointmentId) orConditions.push({ appointmentId });

  if (!orConditions.length) throw new ApiError(400, "Missing reservation identifier.");

  const payment = await db.collection(COLLECTIONS.PAYMENTS).findOne({ $or: orConditions });
  if (!payment) throw new ApiError(404, "Payment reservation not found.");
  if (payment.patientId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "Not authorized to cancel this reservation.");
  }

  return applyPaymentFailureOrCancellation({
    sessionId: payment.stripeSessionId,
    transactionId: payment.transactionId,
    appointmentId: payment.appointmentId,
    nextStatus: "cancelled",
    reason: "Cancelled by patient during checkout",
  });
}

export async function getPaymentStatusBySession(user, sessionId) {
  const db = getDb();
  const payment = await db.collection(COLLECTIONS.PAYMENTS).findOne({
    $or: [{ stripeSessionId: sessionId }, { transactionId: sessionId }],
  });
  if (!payment) throw new ApiError(404, "Payment record not found.");
  if (payment.patientId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "Not authorized to view this payment.");
  }
  const appointment = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .findOne({ _id: toObjectId(payment.appointmentId, "appointment ID") });
  return {
    payment: { ...payment, _id: payment._id.toString() },
    appointment: appointment ? { ...appointment, _id: appointment._id.toString() } : null,
  };
}

export async function getPatientPaymentHistory(userId) {
  const db = getDb();
  const payments = await db
    .collection(COLLECTIONS.PAYMENTS)
    .find({ patientId: userId })
    .sort({ createdAt: -1 })
    .toArray();
  return payments.map((p) => ({ ...p, _id: p._id.toString() }));
}

export async function getTransactionDetails(user, transactionId) {
  const db = getDb();
  const payment = await db.collection(COLLECTIONS.PAYMENTS).findOne({ transactionId });
  if (!payment) throw new ApiError(404, "Transaction not found.");
  if (payment.patientId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "Not authorized to view this transaction.");
  }
  const appointment = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .findOne({ _id: toObjectId(payment.appointmentId, "appointment ID") });
  return {
    payment: { ...payment, _id: payment._id.toString() },
    appointment: appointment ? { ...appointment, _id: appointment._id.toString() } : null,
  };
}

export async function listAllPaymentsAdmin({ status = "", search = "" } = {}) {
  const db = getDb();
  const filter = {};
  const normalizedStatus = String(status).trim().toLowerCase();
  if (normalizedStatus && normalizedStatus !== "all") {
    filter.paymentStatus = new RegExp(`^${normalizedStatus}$`, "i");
  }
  if (search) {
    filter.transactionId = new RegExp(
      String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
  }
  const payments = await db
    .collection(COLLECTIONS.PAYMENTS)
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
  return payments.map((p) => ({ ...p, _id: p._id.toString() }));
}
