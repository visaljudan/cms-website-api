import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      unique: true,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9_.-]+$/,
    },
    email: {
      type: String,
      unique: true,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    avatar: {
      type: String,
      required: true,
      trim: true,
    },
    avatarFileId: {
      type: String,
      default: null,
      trim: true,
    },
    cover: {
      type: String,
      default: "",
      trim: true,
    },
    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    totalArticle: {
      type: Number,
      default: 0,
      min: 0,
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive", "pending", "suspended", "banned", "deleted"],
      default: "active",
    },
  },
  { timestamps: true }
);

userSchema.index({ roleId: 1, status: 1 });
userSchema.index({ status: 1, createdAt: -1 });

const User = mongoose.model("User", userSchema);
export default User;
