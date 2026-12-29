import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { prescriptionSchema } from "./prescription.validation.js";
import * as ctrl from "./prescription.controller.js";

export const prescriptionRouter = Router();
prescriptionRouter.get("/my", verifyAuth, authorizeRoles("user", "admin"), ctrl.getMine);
prescriptionRouter.post("/", verifyAuth, authorizeRoles("operator", "admin"), validateRequest({ body: prescriptionSchema }), ctrl.create);
prescriptionRouter.get("/appointment/:id", verifyAuth, ctrl.getByAppointment);
prescriptionRouter.patch("/:id", verifyAuth, authorizeRoles("operator", "admin"), validateRequest({ body: prescriptionSchema.partial() }), ctrl.update);
