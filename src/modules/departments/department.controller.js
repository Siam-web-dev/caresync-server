import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as deptService from "./department.service.js";

export const list = asyncHandler(async (_req, res) => {
  const departments = await deptService.listDepartments();
  sendSuccess(res, { message: "Departments retrieved", data: { departments } });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await deptService.getDepartmentById(req.params.id);
  sendSuccess(res, { message: "Department details retrieved", data });
});

export const create = asyncHandler(async (req, res) => {
  const department = await deptService.createDepartment(req.body);
  sendSuccess(res, { statusCode: 201, message: "Department created successfully", data: { department } });
});

export const update = asyncHandler(async (req, res) => {
  const department = await deptService.updateDepartment(req.params.id, req.body);
  sendSuccess(res, { message: "Department updated successfully", data: { department } });
});

export const remove = asyncHandler(async (req, res) => {
  await deptService.deleteDepartment(req.params.id);
  sendSuccess(res, { message: "Department deleted successfully" });
});
