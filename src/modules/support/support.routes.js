import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { contactLimiter } from "../../middlewares/rateLimiter.js";
import { contactSchema, ticketUpdateSchema } from "./support.validation.js";
import * as ctrl from "./support.controller.js";

export const contactRouter = Router();
contactRouter.post("/", contactLimiter, validateRequest({ body: contactSchema }), ctrl.submit);

export const adminSupportRouter = Router();
adminSupportRouter.use(verifyAuth, authorizeRoles("admin"));
adminSupportRouter.get("/", ctrl.listAdmin);
adminSupportRouter.patch("/:id", validateRequest({ body: ticketUpdateSchema }), ctrl.updateAdmin);
