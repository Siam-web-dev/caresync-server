import { Router } from "express";
import { getServiceReadiness } from "../config/env.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { profileRouter, adminUsersRouter } from "../modules/users/user.routes.js";
import { doctorRouter, adminDoctorsRouter } from "../modules/doctors/doctor.routes.js";
import { getPublicStats } from "../modules/doctors/doctor.controller.js";
import { departmentRouter } from "../modules/departments/department.routes.js";
import { clinicRouter } from "../modules/clinics/clinic.routes.js";
import { slotRouter } from "../modules/slots/slot.routes.js";
import { appointmentRouter, adminAppointmentsRouter } from "../modules/appointments/appointment.routes.js";
import { paymentRouter, adminPaymentsRouter } from "../modules/payments/payment.routes.js";
import { prescriptionRouter } from "../modules/prescriptions/prescription.routes.js";
import { analyticsRouter } from "../modules/analytics/analytics.routes.js";
import { aiRouter } from "../modules/ai/ai.routes.js";
import { reviewRouter } from "../modules/reviews/review.routes.js";
import { savedDoctorsRouter } from "../modules/saved-doctors/savedDoctor.routes.js";
import { contactRouter, adminSupportRouter } from "../modules/support/support.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  sendSuccess(res, {
    message: "CareSync API is running",
    data: {
      status: "ok",
      timestamp: new Date().toISOString(),
      services: getServiceReadiness(),
    },
  });
});

router.get("/stats/public", getPublicStats);

// Public & authenticated feature modules
router.use("/profile", profileRouter);
router.use("/doctors", doctorRouter);
router.use("/departments", departmentRouter);
router.use("/clinics", clinicRouter);
router.use("/slots", slotRouter);
router.use("/appointments", appointmentRouter);
router.use("/payments", paymentRouter);
router.use("/prescriptions", prescriptionRouter);
router.use("/analytics", analyticsRouter);
router.use("/ai", aiRouter);
router.use("/reviews", reviewRouter);
router.use("/saved-doctors", savedDoctorsRouter);
router.use("/contact", contactRouter);

// Admin modules
router.use("/admin/users", adminUsersRouter);
router.use("/admin/doctors", adminDoctorsRouter);
router.use("/admin/appointments", adminAppointmentsRouter);
router.use("/admin/payments", adminPaymentsRouter);
router.use("/admin/support-tickets", adminSupportRouter);

export default router;
