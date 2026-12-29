import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as doctorService from "./doctor.service.js";

export const listDoctors = asyncHandler(async (req, res) => {
  const data = await doctorService.listVerifiedDoctors(req.validatedQuery || req.query);
  sendSuccess(res, { message: "Doctors retrieved successfully", data });
});

export const getFeatured = asyncHandler(async (_req, res) => {
  const doctors = await doctorService.getFeaturedDoctors();
  sendSuccess(res, { message: "Featured doctors retrieved", data: { doctors } });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await doctorService.getDoctorDetails(req.params.id, req.user);
  sendSuccess(res, { message: "Doctor details retrieved", data });
});

export const getMe = asyncHandler(async (req, res) => {
  const doctor = await doctorService.getDoctorByUserId(req.user.id);
  sendSuccess(res, {
    message: doctor ? "Doctor profile retrieved" : "No doctor profile found yet",
    data: { doctor },
  });
});

export const upsertProfile = asyncHandler(async (req, res) => {
  const { created, doctor } = await doctorService.upsertDoctorProfile(req.user, req.body);
  sendSuccess(res, {
    statusCode: created ? 201 : 200,
    message: created
      ? "Doctor profile submitted and pending admin verification."
      : "Doctor profile updated successfully",
    data: { doctor },
  });
});

export const getPublicStats = asyncHandler(async (_req, res) => {
  const data = await doctorService.getPublicStats();
  sendSuccess(res, { message: "Platform statistics retrieved", data });
});

export const listAllAdmin = asyncHandler(async (req, res) => {
  const doctors = await doctorService.listAllDoctorsAdmin(req.query.status);
  sendSuccess(res, { message: "Doctor applications retrieved", data: { doctors } });
});

export const verifyDoctor = asyncHandler(async (req, res) => {
  const doctor = await doctorService.updateDoctorVerification(req.params.id, req.body);
  sendSuccess(res, {
    message: `Doctor verification status updated to ${req.body.verificationStatus}.`,
    data: { doctor },
  });
});
