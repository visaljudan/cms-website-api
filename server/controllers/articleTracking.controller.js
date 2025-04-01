import Article from "../models/article.model.js";
import ArticleTracking from "../models/articleTracking.model.js";
import { sendSuccess, sendError } from "../utils/response.js";

export const trackArticleEvent = async (req, res, next) => {
  try {
    const { articleId, eventType, metadata } = req.body;
    const userId = req.user ? req.user._id : null;

    // Article Id
    if (!articleId) return sendError(res, 400, "Article ID is required.");

    // Event Type
    if (!eventType) return sendError(res, 400, "Event type is required.");

    // New article tracking
    const trackingData = new ArticleTracking({
      articleId,
      userId,
      eventType,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
      metadata,
    });
    await trackingData.save();

    // Update into Article table
    const updateField =
      eventType === "view"
        ? { $inc: { views: 1 } }
        : eventType === "like"
        ? { $inc: { likes: 1 } }
        : eventType === "share"
        ? { $inc: { shares: 1 } }
        : null;

    if (updateField) {
      await Article.findByIdAndUpdate(articleId, updateField);
    }

    return sendSuccess(res, 201, "Article event tracked successfully");
  } catch (error) {
    next(error);
  }
};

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
