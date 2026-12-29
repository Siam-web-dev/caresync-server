import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as paymentService from "./payment.service.js";

export const createCheckoutSession = asyncHandler(async (req, res) => {
  const data = await paymentService.createCheckoutSession(req.user, req.body.appointmentId);
  if (!data.configured) {
    return sendSuccess(res, {
      statusCode: 503,
      message: data.message,
      data,
    });
  }
  return sendSuccess(res, {
    message: "Stripe checkout session created",
    data,
  });
});

export const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers["stripe-signature"];
  const result = await paymentService.handleStripeWebhookEvent(req.body, signature);
  res.status(200).json({ received: true, ...result });
});

export const cancelReservation = asyncHandler(async (req, res) => {
  const result = await paymentService.cancelPendingReservation(req.user, req.body);
  sendSuccess(res, {
    message: "Pending payment reservation cancelled and slot released.",
    data: result,
  });
});

export const getStatusBySession = asyncHandler(async (req, res) => {
  const data = await paymentService.getPaymentStatusBySession(req.user, req.params.sessionId);
  sendSuccess(res, { message: "Payment status retrieved", data });
});

export const getMyHistory = asyncHandler(async (req, res) => {
  const payments = await paymentService.getPatientPaymentHistory(req.user.id);
  sendSuccess(res, { message: "Payment history retrieved", data: { payments } });
});

export const getTransaction = asyncHandler(async (req, res) => {
  const data = await paymentService.getTransactionDetails(req.user, req.params.id);
  sendSuccess(res, { message: "Transaction details retrieved", data });
});

export const getAllAdmin = asyncHandler(async (req, res) => {
  const payments = await paymentService.listAllPaymentsAdmin({
    status: req.query.status,
    search: req.query.search,
  });
  sendSuccess(res, { message: "Transactions retrieved", data: { payments } });
});
