import mongoose from "mongoose";

const mediaAssetSchema = new mongoose.Schema(
  {
    fileId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    folder: {
      type: String,
      enum: ["articles", "category", "ads", "avatar"],
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

mediaAssetSchema.index({ uploadedBy: 1, createdAt: -1 });

const MediaAsset = mongoose.model("MediaAsset", mediaAssetSchema);
export default MediaAsset;
