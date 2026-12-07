import { fetchAdStats, recordAdEvent } from "../services/adTracking.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const trackAdEvent = asyncHandler(async (req, res) => {
  const result = await recordAdEvent(req.body, {
    userId: req.user?._id || null,
    ipAddress: req.ip || "unknown",
    userAgent: req.headers["user-agent"] || "unknown",
  });

  return sendSuccess(
    res,
    result.tracked ? 201 : 200,
    result.tracked ? "Ad event tracked successfully" : "Ad event deduplicated",
    result
  );
});

export const getAdStats = asyncHandler(async (req, res) => {
  const stats = await fetchAdStats(req.params.id);
  return sendSuccess(res, 200, "Ad statistics fetched successfully", stats);
});
