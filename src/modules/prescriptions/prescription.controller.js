import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as rxService from "./prescription.service.js";

export const create = asyncHandler(async (req, res) => {
  const { updated, prescription } = await rxService.issueOrUpdatePrescription(req.user, req.body);
  sendSuccess(res, {
    statusCode: updated ? 200 : 201,
    message: updated ? "Prescription updated successfully" : "Digital prescription issued successfully",
    data: { prescription },
  });
});

export const getByAppointment = asyncHandler(async (req, res) => {
  const prescription = await rxService.getPrescriptionByAppointment(req.params.id, req.user);
  sendSuccess(res, {
    message: prescription ? "Prescription retrieved" : "No prescription issued yet",
    data: { prescription },
  });
});

export const update = asyncHandler(async (req, res) => {
  const prescription = await rxService.updatePrescription(req.params.id, req.user, req.body);
  sendSuccess(res, { message: "Prescription updated successfully", data: { prescription } });
});

export const getMine = asyncHandler(async (req, res) => {
  const prescriptions = await rxService.listPatientPrescriptions(req.user.id);
  sendSuccess(res, { message: "Prescriptions retrieved", data: { prescriptions } });
});
