import mongoose from "mongoose";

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
    eventType: {
      type: String,
      enum: ["impression", "click"],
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
  },
  { timestamps: true }
);

adTrackingSchema.index({ adId: 1, eventType: 1, createdAt: -1 });
adTrackingSchema.index({ adId: 1, eventType: 1, ipAddress: 1, createdAt: -1 });

const AdTracking = mongoose.model("AdTracking", adTrackingSchema);
export default AdTracking;
