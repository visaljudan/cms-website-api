import mongoose from "mongoose";
import { getAnalyticsRetentionSeconds } from "../utils/analytics.util.js";

const analyticsEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    sessionId: {
      type: String,
      required: true,
      trim: true,
    },
    visitorId: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["page_view", "page_leave", "custom_event"],
      required: true,
    },
    path: {
      type: String,
      required: true,
      default: "/",
      trim: true,
    },
    referrerPath: {
      type: String,
      default: "",
      trim: true,
    },
    pageTitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },
    eventName: {
      type: String,
      default: "",
      trim: true,
      maxlength: 60,
    },
    durationMs: {
      type: Number,
      default: 0,
      min: 0,
    },
    scrollDepth: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article",
      default: null,
    },
    metadata: {
      type: Object,
      default: {},
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true }
);

analyticsEventSchema.index({ occurredAt: -1, type: 1, path: 1 });
analyticsEventSchema.index({ sessionId: 1, path: 1, type: 1, occurredAt: -1 });
analyticsEventSchema.index({ occurredAt: -1, type: 1, eventName: 1 });
analyticsEventSchema.index({ occurredAt: -1, type: 1, referrerPath: 1, path: 1 });
analyticsEventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: getAnalyticsRetentionSeconds() }
);

const AnalyticsEvent = mongoose.model("AnalyticsEvent", analyticsEventSchema);
export default AnalyticsEvent;
