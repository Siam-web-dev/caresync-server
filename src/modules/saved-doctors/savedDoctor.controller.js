import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as service from "./savedDoctor.service.js";

export const list = asyncHandler(async (req, res) => {
  const doctors = await service.listSavedDoctors(req.user.id);
  sendSuccess(res, { message: "Saved doctors retrieved", data: { doctors } });
});

export const save = asyncHandler(async (req, res) => {
  await service.saveDoctor(req.user.id, req.params.doctorId);
  sendSuccess(res, { statusCode: 201, message: "Doctor saved to your list." });
});

export const remove = asyncHandler(async (req, res) => {
  await service.removeSavedDoctor(req.user.id, req.params.doctorId);
  sendSuccess(res, { message: "Doctor removed from saved list." });
});
