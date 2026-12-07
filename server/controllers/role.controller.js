import {
  createRole as createRoleRecord,
  deleteRoleById,
  getRoleById,
  listRoles,
  updateRoleById,
} from "../services/role.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const createRole = asyncHandler(async (req, res) => {
  const role = await createRoleRecord(req.body);
  return sendSuccess(res, 201, "Role created successfully.", role);
});

export const getRoles = asyncHandler(async (req, res) => {
  const result = await listRoles(req.query);
  return sendSuccess(res, 200, "Roles fetched successfully.", result);
});

export const getRole = asyncHandler(async (req, res) => {
  const role = await getRoleById(req.params.id);
  return sendSuccess(res, 200, "Role fetched successfully", role);
});

export const updateRole = asyncHandler(async (req, res) => {
  const role = await updateRoleById(req.params.id, req.body);
  return sendSuccess(res, 200, "Role updated successfully", role);
});

export const deleteRole = asyncHandler(async (req, res) => {
  await deleteRoleById(req.params.id);
  return sendSuccess(res, 200, "Role deleted successfully");
});
