import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import * as ctrl from "./savedDoctor.controller.js";

export const savedDoctorsRouter = Router();
savedDoctorsRouter.use(verifyAuth, authorizeRoles("user", "admin"));
savedDoctorsRouter.get("/", ctrl.list);
savedDoctorsRouter.post("/:doctorId", ctrl.save);
savedDoctorsRouter.delete("/:doctorId", ctrl.remove);
