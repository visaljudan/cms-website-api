import mongoose from "mongoose";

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
    eventType: {
      type: String,
      enum: ["view", "share", "read", "like"],
      required: true,
    },
    ipAddress: {
      type: String,
      default: "unknown",
    },
    userAgent: {
      type: String,
      default: "unknown",
    },
    metadata: {
      type: Object,
      default: {},
    },
  },
  { timestamps: true }
);

articleTrackingSchema.index({ articleId: 1, eventType: 1, createdAt: -1 });
articleTrackingSchema.index({ articleId: 1, eventType: 1, ipAddress: 1, createdAt: -1 });

const ArticleTracking = mongoose.model("ArticleTracking", articleTrackingSchema);
export default ArticleTracking;
