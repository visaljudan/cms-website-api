import mongoose from "mongoose";

const adSchema = new mongoose.Schema(
  {
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Advertiser",
      required: true,
    },
    adPlacementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdPlacement",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    image: {
      type: String,
      required: true,
    },
    targetUrl: {
      type: String,
    },
    type: {
      type: String,
      enum: ["banner", "video", "popup", "native"],
    },
    placement: {
      type: String,
      enum: ["header", "sidebar", "footer", "article", "popup"],
    },
    status: {
      type: String,
      enum: ["active", "paused"],
      default: "active",
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    budget: {
      type: Number,
      required: true,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    impressions: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Ad = mongoose.model("Ad", adSchema);
export default Ad;
