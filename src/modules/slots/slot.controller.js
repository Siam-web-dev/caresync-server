import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as slotService from "./slot.service.js";

export const getByDoctor = asyncHandler(async (req, res) => {
  const slots = await slotService.getAvailableSlotsByDoctor(req.params.doctorId, req.query.date);
  sendSuccess(res, { message: "Available slots retrieved", data: { slots } });
});

export const getMine = asyncHandler(async (req, res) => {
  const slots = await slotService.getSlotsByOperatorUser(req.user.id);
  sendSuccess(res, { message: "Doctor slots retrieved", data: { slots } });
});

export const create = asyncHandler(async (req, res) => {
  const slot = await slotService.createSlot(req.user, req.body);
  sendSuccess(res, { statusCode: 201, message: "Consultation slot created successfully", data: { slot } });
});

export const update = asyncHandler(async (req, res) => {
  const slot = await slotService.updateSlot(req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Slot updated successfully", data: { slot } });
});

export const remove = asyncHandler(async (req, res) => {
  await slotService.deleteSlot(req.user, req.params.id);
  sendSuccess(res, { message: "Slot deleted successfully" });
});
