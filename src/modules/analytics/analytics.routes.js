import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import * as ctrl from "./analytics.controller.js";

export const analyticsRouter = Router();
analyticsRouter.get("/operator", verifyAuth, authorizeRoles("operator", "admin"), ctrl.operatorAnalytics);
analyticsRouter.get("/admin", verifyAuth, authorizeRoles("admin"), ctrl.adminAnalytics);
