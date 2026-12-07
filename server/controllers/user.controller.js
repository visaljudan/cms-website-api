import {
  createUserRecord,
  deleteUserById,
  getUserById,
  listUsers,
  updateUserById,
} from "../services/user.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";
import { hasRolePermission } from "../utils/verify.js";

export const createUser = asyncHandler(async (req, res) => {
  const user = await createUserRecord(req.body);
  return sendSuccess(res, 201, "User created successfully.", user);
});

export const getUsers = asyncHandler(async (req, res) => {
  const canReadFull = Boolean(req.role && hasRolePermission(req.role, "users", "read"));
  const result = await listUsers(req.query, { canReadFull });
  return sendSuccess(res, 200, "Users fetched successfully", result);
});

export const getUser = asyncHandler(async (req, res) => {
  const canReadFull = Boolean(req.role && hasRolePermission(req.role, "users", "read"));
  const user = await getUserById(req.params.id, {
    canReadFull,
    actorId: req.user?._id || null,
  });
  return sendSuccess(res, 200, "User details fetched successfully.", user);
});

export const updateUser = asyncHandler(async (req, res) => {
  const result = await updateUserById(req.params.id, req.body, {
    actorId: req.user._id,
    isAdmin: Boolean(req.isAdmin),
  });
  return sendSuccess(res, 200, "User updated successfully", result);
});

export const deleteUser = asyncHandler(async (req, res) => {
  await deleteUserById(req.params.id, {
    actorId: req.user._id,
  });
  return sendSuccess(res, 200, "User deleted successfully.");
});
