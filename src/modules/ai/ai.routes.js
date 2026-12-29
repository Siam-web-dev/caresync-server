import { Router } from "express";
import { aiLimiter } from "../../middlewares/rateLimiter.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { aiChatSchema } from "./ai.validation.js";
import { chat } from "./ai.controller.js";

export const aiRouter = Router();
aiRouter.post("/chat", aiLimiter, validateRequest({ body: aiChatSchema }), chat);
