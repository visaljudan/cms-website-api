import {
  createAdRecord,
  deleteAdById,
  getAdById,
  listAds,
  updateAdById,
} from "../services/ad.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";
import { hasRolePermission } from "../utils/verify.js";

export const createAd = asyncHandler(async (req, res) => {
  const ad = await createAdRecord(req.body);
  return sendSuccess(res, 201, "Ad created successfully", ad);
});

export const getAds = asyncHandler(async (req, res) => {
  const canViewAdminFields = Boolean(req.role && hasRolePermission(req.role, "ads", "read"));
  const result = await listAds(req.query, { canViewAdminFields });
  return sendSuccess(res, 200, "Ads fetched successfully", result);
});

export const getAd = asyncHandler(async (req, res) => {
  const canViewAdminFields = Boolean(req.role && hasRolePermission(req.role, "ads", "read"));
  const ad = await getAdById(req.params.id, { canViewAdminFields });
  return sendSuccess(res, 200, "Ad fetched successfully", ad);
});

export const updateAd = asyncHandler(async (req, res) => {
  const ad = await updateAdById(req.params.id, req.body);
  return sendSuccess(res, 200, "Ad updated successfully", ad);
});

export const deleteAd = asyncHandler(async (req, res) => {
  await deleteAdById(req.params.id);
  return sendSuccess(res, 200, "Ad deleted successfully");
});
