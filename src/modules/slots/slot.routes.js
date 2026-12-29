import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { slotCreateSchema, slotUpdateSchema } from "./slot.validation.js";
import * as ctrl from "./slot.controller.js";

export const slotRouter = Router();
slotRouter.get("/me", verifyAuth, authorizeRoles("operator", "admin"), ctrl.getMine);
slotRouter.get("/doctor/:doctorId", ctrl.getByDoctor);
slotRouter.post("/", verifyAuth, authorizeRoles("operator", "admin"), validateRequest({ body: slotCreateSchema }), ctrl.create);
slotRouter.patch("/:id", verifyAuth, authorizeRoles("operator", "admin"), validateRequest({ body: slotUpdateSchema }), ctrl.update);
slotRouter.delete("/:id", verifyAuth, authorizeRoles("operator", "admin"), ctrl.remove);
