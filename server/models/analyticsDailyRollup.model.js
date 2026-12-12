import mongoose from "mongoose";

/**
 * Permanent daily aggregated analytics metrics (~365 compact documents/year).
 * Preserves long-term daily/weekly/monthly trends even after raw event TTL expiration.
 */
const analyticsDailyRollupSchema = new mongoose.Schema(
  {
    dateKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    sessions: {
      type: Number,
      default: 0,
      min: 0,
    },
    newVisitors: {
      type: Number,
      default: 0,
      min: 0,
    },
    returningVisitors: {
      type: Number,
      default: 0,
      min: 0,
    },
    pageViews: {
      type: Number,
      default: 0,
      min: 0,
    },
    customEvents: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalDurationMs: {
      type: Number,
      default: 0,
      min: 0,
    },
    sources: {
      direct: { type: Number, default: 0, min: 0 },
      search: { type: Number, default: 0, min: 0 },
      social: { type: Number, default: 0, min: 0 },
      referral: { type: Number, default: 0, min: 0 },
      campaign: { type: Number, default: 0, min: 0 },
    },
    devices: {
      desktop: { type: Number, default: 0, min: 0 },
      mobile: { type: Number, default: 0, min: 0 },
      tablet: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true }
);

const AnalyticsDailyRollup = mongoose.model("AnalyticsDailyRollup", analyticsDailyRollupSchema);
export default AnalyticsDailyRollup;
