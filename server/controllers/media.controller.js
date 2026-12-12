import {
  deleteMediaAssetByUser,
  getUploadAuthParams,
  registerMediaAsset,
} from "../services/media.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const getMediaUploadAuth = asyncHandler(async (req, res) => {
  const data = getUploadAuthParams({
    folder: req.query.folder,
    role: req.role,
  });
  return sendSuccess(res, 200, "ImageKit upload authentication generated", data);
});

export const registerMedia = asyncHandler(async (req, res) => {
  const data = await registerMediaAsset({
    fileId: req.body.fileId,
    url: req.body.url,
    folder: req.body.folder,
    userId: req.user._id,
    role: req.role,
  });
  return sendSuccess(res, 201, "Media asset registered", data);
});

export const deleteMedia = asyncHandler(async (req, res) => {
  const data = await deleteMediaAssetByUser({
    fileId: req.params.fileId,
    userId: req.user._id,
    isAdmin: req.isAdmin,
  });
  return sendSuccess(res, 200, "Media asset deleted successfully", data);
});
