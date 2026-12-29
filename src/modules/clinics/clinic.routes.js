import { Router } from "express";
import { list } from "./clinic.controller.js";

export const clinicRouter = Router();
clinicRouter.get("/", list);
