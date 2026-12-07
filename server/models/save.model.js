import mongoose from "mongoose";

const saveSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

saveSchema.index({ articleId: 1, userId: 1 }, { unique: true });
saveSchema.index({ userId: 1, createdAt: -1 });

const Save = mongoose.model("Save", saveSchema);
export default Save;
