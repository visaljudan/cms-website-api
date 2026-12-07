import mongoose from "mongoose";

const adPlacementSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    dimensions: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["banner", "sidebar", "popup", "inline"],
      required: true,
    },
  },
  { timestamps: true }
);

adPlacementSchema.index({ type: 1, location: 1 });
adPlacementSchema.index({ createdAt: -1 });

const AdPlacement = mongoose.model("AdPlacement", adPlacementSchema);
export default AdPlacement;
