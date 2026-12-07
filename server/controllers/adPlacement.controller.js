import {
  createAdPlacementRecord,
  deleteAdPlacementById,
  getAdPlacementById,
  listAdPlacements,
  updateAdPlacementById,
} from "../services/adPlacement.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const createAdPlacement = asyncHandler(async (req, res) => {
  const placement = await createAdPlacementRecord(req.body);
  return sendSuccess(res, 201, "Ad placement created successfully.", placement);
});

export const getAdPlacements = asyncHandler(async (req, res) => {
  const result = await listAdPlacements(req.query);
  return sendSuccess(res, 200, "Ad placements fetched successfully.", result);
});

export const getAdPlacement = asyncHandler(async (req, res) => {
  const placement = await getAdPlacementById(req.params.id);
  return sendSuccess(res, 200, "Ad placement retrieved successfully.", placement);
});

export const updateAdPlacement = asyncHandler(async (req, res) => {
  const placement = await updateAdPlacementById(req.params.id, req.body);
  return sendSuccess(res, 200, "Ad placement updated successfully.", placement);
});

export const deleteAdPlacement = asyncHandler(async (req, res) => {
  await deleteAdPlacementById(req.params.id);
  return sendSuccess(res, 200, "Ad placement deleted successfully.");
});
