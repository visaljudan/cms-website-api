import mongoose from "mongoose";

const advertiserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    company: {
      type: String,
      default: "",
      trim: true,
    },
    website: {
      type: String,
      default: "",
      trim: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

advertiserSchema.index({ createdAt: -1 });

const Advertiser = mongoose.model("Advertiser", advertiserSchema);
export default Advertiser;
