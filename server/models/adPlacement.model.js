import mongoose from "mongoose";

const adPlacementSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    location: {
      type: String,
      required: true,
    },
    dimensions: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["banner", "sidebar", "popup", "inline"],
      required: true,
    },
  },
  { timestamps: true }
);

const AdPlacement = mongoose.model("AdPlacement", adPlacementSchema);
export default AdPlacement;
