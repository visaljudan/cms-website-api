import mongoose from "mongoose";

const adPlacementSchema = new mongoose.Schema(
  {
    name: { type: String, required: true }, // e.g., "Sidebar Ad", "Header Banner"
    location: { type: String, required: true }, // e.g., "header", "sidebar"
    dimensions: { type: String, required: true }, // e.g., "300x250"
  },
  { timestamps: true }
);

const AdPlacement = mongoose.model("AdPlacement", adPlacementSchema);
export default AdPlacement;
