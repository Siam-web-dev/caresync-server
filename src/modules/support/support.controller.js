import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./support.service.js";

export const submit = asyncHandler(async (req, res) => {
  const ticketId = await service.createSupportTicket(req.body);
  sendSuccess(res, {
    statusCode: 201,
    message: "Your message has been submitted. Our care team will respond shortly.",
    data: { ticketId },
  });
});

export const listAdmin = asyncHandler(async (_req, res) => {
  const tickets = await service.listSupportTickets();
  sendSuccess(res, { message: "Support tickets retrieved", data: { tickets } });
});

export const updateAdmin = asyncHandler(async (req, res) => {
  const ticket = await service.updateSupportTicket(req.params.id, req.body);
  sendSuccess(res, { message: "Support ticket updated", data: { ticket } });
});
