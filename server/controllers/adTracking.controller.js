import { fetchAdStats, recordAdEvent } from "../services/adTracking.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const trackAdEvent = asyncHandler(async (req, res) => {
  const result = await recordAdEvent(req.body, {
    userId: req.user?._id || null,
    ipAddress: req.ip || "unknown",
    userAgent: req.headers["user-agent"] || "unknown",
  });

  const message = result.tracked
    ? "Ad event tracked successfully"
    : result.filtered
      ? "Ad event filtered"
      : "Ad event deduplicated";

  return sendSuccess(res, result.tracked ? 201 : 200, message, result);
});

export const getAdStats = asyncHandler(async (req, res) => {
  const stats = await fetchAdStats(req.params.id);
  return sendSuccess(res, 200, "Ad statistics fetched successfully", stats);
});
