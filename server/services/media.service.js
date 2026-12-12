import { getEnv } from "../config/env.js";
import { getImageKitClient, isImageKitConfigured } from "../config/imagekit.js";
import { ForbiddenError } from "../core/errors.js";
import MediaAsset from "../models/mediaAsset.model.js";
import Logger from "../utils/logger.js";
import { hasRolePermission } from "../utils/verify.js";

const FOLDER_PERMISSION_RESOURCE = {
  articles: "articles",
  category: "categories",
  ads: "ads",
  avatar: null, // Any active authenticated user may upload their own avatar
};

export const assertFolderUploadPermission = (role, folder) => {
  const resource = FOLDER_PERMISSION_RESOURCE[folder];
  if (!resource) return;

  const allowed =
    hasRolePermission(role, resource, "create") || hasRolePermission(role, resource, "update");

  if (!allowed) {
    throw new ForbiddenError(
      `Forbidden - Insufficient permissions to upload to '${folder}'.`,
      "FORBIDDEN_UPLOAD_FOLDER"
    );
  }
};

export const getUploadAuthParams = ({ folder, role }) => {
  assertFolderUploadPermission(role, folder);

  const client = getImageKitClient();
  const env = getEnv();
  const authParams = client.helper.getAuthenticationParameters();

  return {
    token: authParams.token,
    expire: authParams.expire,
    signature: authParams.signature,
    publicKey: env.imageKitPublicKey || "public_test_key",
    urlEndpoint: env.imageKitUrlEndpoint || "https://ik.imagekit.io/test",
    folder: `/cms/${folder}`,
  };
};

export const registerMediaAsset = async ({ fileId, url, folder, userId, role }) => {
  assertFolderUploadPermission(role, folder);

  const asset = await MediaAsset.findOneAndUpdate(
    { fileId },
    {
      $setOnInsert: {
        fileId,
        url,
        folder,
        uploadedBy: userId,
      },
    },
    { upsert: true, new: true }
  ).lean();

  return {
    fileId: asset.fileId,
    url: asset.url,
    folder: asset.folder,
  };
};

const isNotFoundImageKitError = (error) => {
  const msg = String(error?.message || "").toLowerCase();
  const status = error?.status || error?.statusCode;
  return status === 404 || msg.includes("does not exist") || msg.includes("not found");
};

/**
 * Best-effort ImageKit asset deletion used during record replacement or deletion.
 * Logs errors without crashing the primary database operation.
 */
export const deleteImageKitFileSafe = async (fileId) => {
  if (!fileId || typeof fileId !== "string") {
    return { deleted: false, skipped: true };
  }

  if (!isImageKitConfigured()) {
    return { deleted: false, skipped: true };
  }

  try {
    const client = getImageKitClient();
    await client.files.delete(fileId);
    await MediaAsset.deleteOne({ fileId });
    return { deleted: true, skipped: false };
  } catch (error) {
    if (isNotFoundImageKitError(error)) {
      await MediaAsset.deleteOne({ fileId }).catch(() => {});
      return { deleted: false, notFound: true };
    }
    Logger.warn("Failed to delete ImageKit file during cleanup", {
      fileId,
      error: error?.message || String(error),
    });
    return { deleted: false, error: error?.message || "delete_failed" };
  }
};

/**
 * Explicit user-triggered asset deletion (e.g., removing an unsaved uploaded preview).
 * Strictly enforces ownership or Admin role before deleting from ImageKit.
 */
export const deleteMediaAssetByUser = async ({ fileId, userId, isAdmin }) => {
  const asset = await MediaAsset.findOne({ fileId }).lean();

  if (!isAdmin) {
    if (!asset || asset.uploadedBy.toString() !== userId.toString()) {
      throw new ForbiddenError(
        "Forbidden - You can only delete media files that you uploaded.",
        "FORBIDDEN_MEDIA_DELETE"
      );
    }
  }

  const client = getImageKitClient();
  try {
    await client.files.delete(fileId);
  } catch (error) {
    if (!isNotFoundImageKitError(error)) {
      throw error;
    }
  }

  await MediaAsset.deleteOne({ fileId });
  return { deleted: true, fileId };
};
