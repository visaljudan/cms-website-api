import { fetchArticleStats, recordArticleEvent } from "../services/articleTracking.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const trackArticleEvent = asyncHandler(async (req, res) => {
  const result = await recordArticleEvent(req.body, {
    userId: req.user?._id || null,
    ipAddress: req.ip || "unknown",
    userAgent: req.headers["user-agent"] || "unknown",
  });

  const message = result.tracked
    ? "Article event tracked successfully"
    : result.filtered
      ? "Article event filtered"
      : "Article event deduplicated";

  return sendSuccess(res, result.tracked ? 201 : 200, message, result);
});

export const getArticleStats = asyncHandler(async (req, res) => {
  const stats = await fetchArticleStats(req.params.articleId);
  return sendSuccess(res, 200, "Article stats fetched successfully", stats);
});
