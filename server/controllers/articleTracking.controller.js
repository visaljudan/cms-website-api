import ArticleTracking from "../models/articleTracking.model.js";
import { sendSuccess, sendError } from "../utils/response.js";

// ✅ Track an article event (view, share, read)
export const trackArticleEvent = async (req, res, next) => {
  try {
    const { articleId, eventType } = req.body;
    const userId = req.user ? req.user._id : null; // If user is logged in

    if (!articleId || !eventType)
      return sendError(res, 400, "Article ID and event type are required");

    const trackingData = new ArticleTracking({
      articleId,
      userId,
      eventType,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    await trackingData.save();

    return sendSuccess(res, 201, "Article event tracked successfully");
  } catch (error) {
    next(error);
  }
};

// ✅ Get article tracking stats
export const getArticleStats = async (req, res, next) => {
  try {
    const { articleId } = req.params;

    if (!articleId) return sendError(res, 400, "Article ID is required");

    const views = await ArticleTracking.countDocuments({
      articleId,
      eventType: "view",
    });
    const shares = await ArticleTracking.countDocuments({
      articleId,
      eventType: "share",
    });
    const reads = await ArticleTracking.countDocuments({
      articleId,
      eventType: "read",
    });

    return sendSuccess(res, 200, "Article stats fetched successfully", {
      views,
      shares,
      reads,
    });
  } catch (error) {
    next(error);
  }
};
