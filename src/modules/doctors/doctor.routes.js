import { Router } from "express";
import { verifyAuth, optionalAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
  doctorProfileSchema,
  doctorQuerySchema,
  adminDoctorVerifySchema,
} from "./doctor.validation.js";
import * as doctorCtrl from "./doctor.controller.js";
import { reviewSchema } from "../reviews/review.validation.js";
import * as reviewCtrl from "../reviews/review.controller.js";

export const doctorRouter = Router();
// Fixed routes BEFORE dynamic :id
doctorRouter.get("/featured", doctorCtrl.getFeatured);
doctorRouter.get("/me", verifyAuth, authorizeRoles("operator", "admin"), doctorCtrl.getMe);
doctorRouter.post(
  "/profile",
  verifyAuth,
  authorizeRoles("operator", "admin"),
  validateRequest({ body: doctorProfileSchema }),
  doctorCtrl.upsertProfile
);
doctorRouter.patch(
  "/profile",
  verifyAuth,
  authorizeRoles("operator", "admin"),
  validateRequest({ body: doctorProfileSchema }),
  doctorCtrl.upsertProfile
);
doctorRouter.get("/", validateRequest({ query: doctorQuerySchema }), doctorCtrl.listDoctors);
doctorRouter.get("/:id", optionalAuth, doctorCtrl.getById);
doctorRouter.post(
  "/:doctorId/reviews",
  verifyAuth,
  authorizeRoles("user", "admin"),
  validateRequest({ body: reviewSchema }),
  reviewCtrl.createReview
);

export const adminDoctorsRouter = Router();
adminDoctorsRouter.use(verifyAuth, authorizeRoles("admin"));
adminDoctorsRouter.get("/", doctorCtrl.listAllAdmin);
adminDoctorsRouter.patch(
  "/:id/verify",
  validateRequest({ body: adminDoctorVerifySchema }),
  doctorCtrl.verifyDoctor
);
