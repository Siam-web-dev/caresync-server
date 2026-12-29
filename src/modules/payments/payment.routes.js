import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { createCheckoutSessionSchema, cancelReservationSchema } from "./payment.validation.js";
import * as ctrl from "./payment.controller.js";

export const paymentRouter = Router();

// Note: POST /api/v1/payments/webhook is mounted directly in src/app.js
// with express.raw({ type: "application/json" }) BEFORE express.json().

paymentRouter.post(
  "/create-checkout-session",
  verifyAuth,
  authorizeRoles("user", "admin"),
  validateRequest({ body: createCheckoutSessionSchema }),
  ctrl.createCheckoutSession
);
// Compatibility alias for existing booking calls
paymentRouter.post(
  "/initiate",
  verifyAuth,
  authorizeRoles("user", "admin"),
  validateRequest({ body: createCheckoutSessionSchema }),
  ctrl.createCheckoutSession
);
paymentRouter.post(
  "/cancel-reservation",
  verifyAuth,
  authorizeRoles("user", "admin"),
  validateRequest({ body: cancelReservationSchema }),
  ctrl.cancelReservation
);
paymentRouter.get("/status/:sessionId", verifyAuth, ctrl.getStatusBySession);
paymentRouter.get("/my-history", verifyAuth, authorizeRoles("user", "admin"), ctrl.getMyHistory);
paymentRouter.get("/transactions/:id", verifyAuth, ctrl.getTransaction);

export const adminPaymentsRouter = Router();
adminPaymentsRouter.use(verifyAuth, authorizeRoles("admin"));
adminPaymentsRouter.get("/", ctrl.getAllAdmin);
