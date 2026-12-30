import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { generateHealthAssistantReply } from "./ai.service.js";

export const chat = asyncHandler(async (req, res) => {
  const data = await generateHealthAssistantReply(req.body);
  sendSuccess(res, { message: "AI response generated", data });
});
