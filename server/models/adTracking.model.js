import mongoose from "mongoose";
import { getAnalyticsRetentionSeconds } from "../utils/analytics.util.js";

const adTrackingSchema = new mongoose.Schema(
  {
    adId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ad",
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
      enum: ["impression", "click"],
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
  },
  { timestamps: true }
);

adTrackingSchema.index({ adId: 1, eventType: 1, createdAt: -1 });
adTrackingSchema.index({ adId: 1, eventType: 1, ipHash: 1, createdAt: -1 });
adTrackingSchema.index({ adId: 1, eventType: 1, sessionId: 1, createdAt: -1 });
adTrackingSchema.index({ createdAt: -1, eventType: 1 });
adTrackingSchema.index({ createdAt: 1 }, { expireAfterSeconds: getAnalyticsRetentionSeconds() });

const AdTracking = mongoose.model("AdTracking", adTrackingSchema);
export default AdTracking;
