import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as reviewService from "./review.service.js";

export const createReview = asyncHandler(async (req, res) => {
  await reviewService.addDoctorReview(req.params.doctorId, req.user, req.body);
  sendSuccess(res, { statusCode: 201, message: "Thank you for sharing your review!" });
});

export const getRecent = asyncHandler(async (_req, res) => {
  const reviews = await reviewService.listRecentReviews(6);
  sendSuccess(res, { message: "Recent reviews retrieved", data: { reviews } });
});
