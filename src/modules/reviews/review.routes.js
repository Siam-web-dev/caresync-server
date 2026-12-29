import { Router } from "express";
import { getRecent } from "./review.controller.js";

export const reviewRouter = Router();
reviewRouter.get("/recent", getRecent);
