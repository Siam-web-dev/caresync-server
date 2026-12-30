import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { listClinics } from "./clinic.service.js";

export const list = asyncHandler(async (_req, res) => {
  const clinics = await listClinics();
  sendSuccess(res, { message: "Clinics retrieved", data: { clinics } });
});
