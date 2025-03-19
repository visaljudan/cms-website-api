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
      default: null, // Can be null for guest users
    },
    eventType: {
      type: String,
      enum: ["view", "share", "read"],
      required: true,
    },
    ipAddress: {
      type: String,
      required: true,
    },
    userAgent: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const ArticleTracking = mongoose.model(
  "ArticleTracking",
  articleTrackingSchema
);

export default ArticleTracking;
