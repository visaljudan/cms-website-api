import mongoose from "mongoose";
import { getAnalyticsRetentionSeconds } from "../utils/analytics.util.js";

const articleTrackingSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    sessionId: {
      type: String,
      default: null,
      trim: true,
    },
    eventType: {
      type: String,
      enum: ["view", "share", "read", "like"],
      required: true,
    },
    ipHash: {
      type: String,
      default: "unknown",
    },
    userAgent: {
      type: String,
      default: "unknown",
      maxlength: 250,
    },
    metadata: {
      type: Object,
      default: {},
    },
  },
  { timestamps: true }
);

articleTrackingSchema.index({ articleId: 1, eventType: 1, createdAt: -1 });
articleTrackingSchema.index({ articleId: 1, eventType: 1, ipHash: 1, createdAt: -1 });
articleTrackingSchema.index({ articleId: 1, eventType: 1, sessionId: 1, createdAt: -1 });
articleTrackingSchema.index({ articleId: 1, eventType: 1, userId: 1 });
articleTrackingSchema.index({ createdAt: -1, eventType: 1 });
articleTrackingSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: getAnalyticsRetentionSeconds() }
);

const ArticleTracking = mongoose.model("ArticleTracking", articleTrackingSchema);
export default ArticleTracking;
