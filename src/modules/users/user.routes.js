import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
  userProfileUpdateSchema,
  adminRoleUpdateSchema,
  adminStatusUpdateSchema,
} from "./user.validation.js";
import * as userCtrl from "./user.controller.js";

export const profileRouter = Router();
profileRouter.get("/me", verifyAuth, userCtrl.getMyProfile);
profileRouter.patch(
  "/me",
  verifyAuth,
  validateRequest({ body: userProfileUpdateSchema }),
  userCtrl.updateMyProfile
);

export const adminUsersRouter = Router();
adminUsersRouter.use(verifyAuth, authorizeRoles("admin"));
adminUsersRouter.get("/", userCtrl.listAdminUsers);
adminUsersRouter.patch(
  "/:id/role",
  validateRequest({ body: adminRoleUpdateSchema }),
  userCtrl.updateRole
);
adminUsersRouter.patch(
  "/:id/status",
  validateRequest({ body: adminStatusUpdateSchema }),
  userCtrl.updateStatus
);
