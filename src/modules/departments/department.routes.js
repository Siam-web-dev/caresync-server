import { Router } from "express";
import { verifyAuth } from "../../middlewares/verifyAuth.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { departmentSchema } from "./department.validation.js";
import * as ctrl from "./department.controller.js";

export const departmentRouter = Router();
departmentRouter.get("/", ctrl.list);
departmentRouter.get("/:id", ctrl.getById);
departmentRouter.post("/", verifyAuth, authorizeRoles("admin"), validateRequest({ body: departmentSchema }), ctrl.create);
departmentRouter.patch("/:id", verifyAuth, authorizeRoles("admin"), validateRequest({ body: departmentSchema.partial() }), ctrl.update);
departmentRouter.delete("/:id", verifyAuth, authorizeRoles("admin"), ctrl.remove);
