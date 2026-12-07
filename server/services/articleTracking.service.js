import mongoose from "mongoose";
import { BadRequestError, NotFoundError, UnauthorizedError } from "../core/errors.js";
import Article from "../models/article.model.js";
import ArticleTracking from "../models/articleTracking.model.js";

const DEDUP_WINDOW_MS = {
  view: 10 * 60 * 1000, // 10 minutes
  read: 10 * 60 * 1000,
  like: 60 * 1000,
  share: 30 * 1000,
};

export const recordArticleEvent = async (
  { articleId, eventType, metadata },
  { userId = null, ipAddress = "unknown", userAgent = "unknown" } = {}
) => {
  if (eventType === "like" && !userId) {
    throw new UnauthorizedError("Authentication is required to like an article.", "AUTH_REQUIRED");
  }

  const article = await Article.findById(articleId).select("_id status").lean();
  if (!article) {
    throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
  }
  if (article.status !== "published") {
    throw new BadRequestError(
      "Cannot track events for an unpublished article.",
      "ARTICLE_NOT_PUBLISHED"
    );
  }

  const windowMs = DEDUP_WINDOW_MS[eventType] || 60 * 1000;
  const cutoff = new Date(Date.now() - windowMs);

  const duplicateQuery =
    eventType === "like"
      ? { articleId, eventType: "like", userId }
      : { articleId, eventType, ipAddress, createdAt: { $gte: cutoff } };

  const duplicate = await ArticleTracking.exists(duplicateQuery);

  if (duplicate) {
    return { tracked: false, deduplicated: true };
  }

  await ArticleTracking.create({
    articleId,
    userId,
    eventType,
    ipAddress,
    userAgent: userAgent || "unknown",
    metadata: metadata || {},
  });

  const counterMap = {
    view: { views: 1 },
    like: { likes: 1 },
    share: { shares: 1 },
  };

  if (counterMap[eventType]) {
    await Article.findByIdAndUpdate(articleId, { $inc: counterMap[eventType] });
  }

  return { tracked: true, deduplicated: false };
};

export const fetchArticleStats = async (articleId) => {
  const article = await Article.findById(articleId).select("_id views likes shares").lean();
  if (!article) {
    throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
  }

  const grouped = await ArticleTracking.aggregate([
    { $match: { articleId: new mongoose.Types.ObjectId(articleId) } },
    { $group: { _id: "$eventType", count: { $sum: 1 } } },
  ]);

  const counts = { views: 0, shares: 0, reads: 0, likes: 0 };
  for (const row of grouped) {
    if (row._id === "view") counts.views = row.count;
    if (row._id === "share") counts.shares = row.count;
    if (row._id === "read") counts.reads = row.count;
    if (row._id === "like") counts.likes = row.count;
  }

  return counts;
};
