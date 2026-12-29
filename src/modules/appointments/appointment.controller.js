import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as aptService from "./appointment.service.js";

export const create = asyncHandler(async (req, res) => {
  const appointment = await aptService.createAppointment(req.user, req.body);
  sendSuccess(res, {
    statusCode: 201,
    message: "Slot reserved. Proceed to Stripe checkout to confirm your appointment.",
    data: { appointment },
  });
});

export const getPatientList = asyncHandler(async (req, res) => {
  const appointments = await aptService.listPatientAppointments(req.user.id);
  sendSuccess(res, { message: "Patient appointments retrieved", data: { appointments } });
});

export const getOperatorList = asyncHandler(async (req, res) => {
  const appointments = await aptService.listOperatorAppointments(req.user.id);
  sendSuccess(res, { message: "Doctor appointments retrieved", data: { appointments } });
});

export const getAllAdmin = asyncHandler(async (req, res) => {
  const appointments = await aptService.listAllAppointmentsAdmin(req.query.status);
  sendSuccess(res, { message: "All appointments retrieved", data: { appointments } });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await aptService.getAppointmentDetails(req.params.id, req.user);
  sendSuccess(res, { message: "Appointment details retrieved", data });
});

export const cancel = asyncHandler(async (req, res) => {
  const appointment = await aptService.cancelAppointment(
    req.params.id,
    req.user,
    req.body?.reason
  );
  sendSuccess(res, {
    message: "Appointment cancelled and slot released.",
    data: { appointment },
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const appointment = await aptService.updateAppointmentStatus(
    req.params.id,
    req.user,
    req.body
  );
  sendSuccess(res, { message: "Appointment updated successfully", data: { appointment } });
});
