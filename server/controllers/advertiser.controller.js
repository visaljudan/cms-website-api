import {
  createAdvertiserRecord,
  deleteAdvertiserById,
  getAdvertiserById,
  listAdvertisers,
  updateAdvertiserById,
} from "../services/advertiser.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const createAdvertiser = asyncHandler(async (req, res) => {
  const advertiser = await createAdvertiserRecord(req.body);
  return sendSuccess(res, 201, "Advertiser created successfully", advertiser);
});

export const getAdvertisers = asyncHandler(async (req, res) => {
  const result = await listAdvertisers(req.query);
  return sendSuccess(res, 200, "Advertisers fetched successfully", result);
});

export const getAdvertiser = asyncHandler(async (req, res) => {
  const advertiser = await getAdvertiserById(req.params.id);
  return sendSuccess(res, 200, "Advertiser fetched successfully.", advertiser);
});

export const updateAdvertiser = asyncHandler(async (req, res) => {
  const advertiser = await updateAdvertiserById(req.params.id, req.body);
  return sendSuccess(res, 200, "Advertiser updated successfully", advertiser);
});

export const deleteAdvertiser = asyncHandler(async (req, res) => {
  await deleteAdvertiserById(req.params.id);
  return sendSuccess(res, 200, "Advertiser deleted successfully");
});
