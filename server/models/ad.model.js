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
      default: "",
      trim: true,
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    imageFileId: {
      type: String,
      default: null,
      trim: true,
    },
    targetUrl: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["banner", "video", "popup", "native"],
      required: true,
    },
    placement: {
      type: String,
      enum: ["header", "sidebar", "footer", "article", "popup"],
      required: true,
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
      min: 0.01,
    },
    clicks: {
      type: Number,
      default: 0,
      min: 0,
    },
    impressions: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

adSchema.index({ status: 1, startDate: 1, endDate: 1 });
adSchema.index({ adPlacementId: 1, status: 1 });
adSchema.index({ advertiserId: 1, createdAt: -1 });

const Ad = mongoose.model("Ad", adSchema);
export default Ad;
