import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as analyticsService from "./analytics.service.js";

export const operatorAnalytics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getOperatorAnalytics(req.user.id);
  sendSuccess(res, { message: "Operator analytics retrieved", data });
});

export const adminAnalytics = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getAdminAnalytics();
  sendSuccess(res, { message: "Admin analytics retrieved", data });
});
