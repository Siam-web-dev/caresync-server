import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import * as userService from "./user.service.js";

export const getMyProfile = asyncHandler(async (req, res) => {
  const user = await userService.getUserProfile(req.user);
  sendSuccess(res, { message: "Profile retrieved", data: { user } });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const user = await userService.updateUserProfile(req.user, req.body);
  sendSuccess(res, { message: "Profile updated successfully", data: { user } });
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const users = await userService.listUsers({
    search: req.query.search,
    role: req.query.role,
  });
  sendSuccess(res, { message: "Users retrieved", data: { users } });
});

export const updateRole = asyncHandler(async (req, res) => {
  const user = await userService.changeUserRole(req.params.id, req.body.role);
  sendSuccess(res, { message: "User role updated", data: { user } });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const user = await userService.changeUserStatus(
    req.params.id,
    req.body.status,
    req.user.id
  );
  sendSuccess(res, {
    message: `User account ${req.body.status}.`,
    data: { user },
  });
});
