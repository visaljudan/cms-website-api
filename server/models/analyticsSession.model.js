import mongoose from "mongoose";
import { getAnalyticsRetentionSeconds } from "../utils/analytics.util.js";

const analyticsSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    visitorId: {
      type: String,
      required: true,
      trim: true,
    },
    isReturning: {
      type: Boolean,
      default: false,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lastActivityAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    durationMs: {
      type: Number,
      default: 0,
      min: 0,
    },
    pageViewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    eventCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    engaged: {
      type: Boolean,
      default: false,
    },
    isBounce: {
      type: Boolean,
      default: true,
    },
    landingPage: {
      type: String,
      default: "/",
      trim: true,
    },
    exitPage: {
      type: String,
      default: "/",
      trim: true,
    },
    trafficSource: {
      type: String,
      enum: ["direct", "search", "social", "referral", "campaign"],
      default: "direct",
    },
    referrerDomain: {
      type: String,
      default: "",
      trim: true,
    },
    utm: {
      source: { type: String, default: "", trim: true },
      medium: { type: String, default: "", trim: true },
      campaign: { type: String, default: "", trim: true },
      term: { type: String, default: "", trim: true },
      content: { type: String, default: "", trim: true },
    },
    deviceType: {
      type: String,
      enum: ["desktop", "mobile", "tablet"],
      default: "desktop",
    },
    browser: {
      type: String,
      default: "Other",
      trim: true,
    },
    os: {
      type: String,
      default: "Other",
      trim: true,
    },
    ipHash: {
      type: String,
      default: "unknown",
    },
  },
  { timestamps: true }
);

analyticsSessionSchema.index({ startedAt: -1 });
analyticsSessionSchema.index({ visitorId: 1, startedAt: -1 });
analyticsSessionSchema.index({ startedAt: -1, trafficSource: 1 });
analyticsSessionSchema.index({ startedAt: -1, deviceType: 1 });
analyticsSessionSchema.index({ startedAt: -1, landingPage: 1 });
analyticsSessionSchema.index({ startedAt: -1, exitPage: 1 });
analyticsSessionSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: getAnalyticsRetentionSeconds() }
);

const AnalyticsSession = mongoose.model("AnalyticsSession", analyticsSessionSchema);
export default AnalyticsSession;
