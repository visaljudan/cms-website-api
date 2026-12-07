import mongoose from "mongoose";

const likeCommentSchema = new mongoose.Schema(
  {
    commentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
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

likeCommentSchema.index({ commentId: 1, userId: 1 }, { unique: true });
likeCommentSchema.index({ userId: 1, createdAt: -1 });

const LikeComment = mongoose.model("LikeComment", likeCommentSchema);
export default LikeComment;
