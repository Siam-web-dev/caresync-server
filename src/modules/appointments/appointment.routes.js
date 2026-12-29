import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { appointmentCreateSchema, appointmentStatusSchema } from "./appointment.validation.js";
import * as ctrl from "./appointment.controller.js";

export const appointmentRouter = Router();
appointmentRouter.post("/", verifyAuth, authorizeRoles("user", "admin"), validateRequest({ body: appointmentCreateSchema }), ctrl.create);
appointmentRouter.get("/patient", verifyAuth, authorizeRoles("user", "admin"), ctrl.getPatientList);
appointmentRouter.get("/operator", verifyAuth, authorizeRoles("operator", "admin"), ctrl.getOperatorList);
appointmentRouter.get("/:id", verifyAuth, ctrl.getById);
appointmentRouter.patch("/:id/cancel", verifyAuth, ctrl.cancel);
appointmentRouter.patch("/:id/status", verifyAuth, authorizeRoles("operator", "admin"), validateRequest({ body: appointmentStatusSchema }), ctrl.updateStatus);

export const adminAppointmentsRouter = Router();
adminAppointmentsRouter.use(verifyAuth, authorizeRoles("admin"));
adminAppointmentsRouter.get("/", ctrl.getAllAdmin);
