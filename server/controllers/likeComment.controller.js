import mongoose from "mongoose";
import Comment from "../models/comment.model.js";
import LikeComment from "../models/likeComment.model.js";
import {
  formatLikeComment,
  sendError,
  sendSuccess,
} from "../utils/response.js";
import {
  emitCommentEvent,
  emitLinkCommentEvent,
} from "../utils/socketioFunctions.js";

// Controller to like a comment
export const likeComment = async (req, res, next) => {
  try {
    const { commentId } = req.body;
    const userId = req.user?._id;

    // Comment ID
    if (!commentId) {
      return sendError(res, 400, "Comment ID is required.");
    }

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return sendError(res, 400, "Invalid Comment ID format.");
    }
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return sendError(res, 404, "Comment not found.");
    }

    // Check if the user has already liked the comment
    const existingLike = await LikeComment.findOne({ commentId, userId });
    if (existingLike) {
      return sendError(res, 400, "You have already liked this comment.");
    }

    // Create a new like
    const newLike = new LikeComment({ commentId, userId });
    await newLike.save();

    // Increment the likes count in the comment
    const updatedComment = await Comment.findByIdAndUpdate(
      commentId,
      { $inc: { likes: 1 } },
      { new: true }
    );

    const populatedComment = await Comment.findById(updatedComment._id)
      .populate("userId", "name avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content");

    emitCommentEvent("commentUpdated", populatedComment);

    // Populate like
    const populatedLike = await LikeComment.findById(newLike._id)
      .populate("commentId", "commentId userId content parentId likes status")
      .populate("userId", "name avatar");

    emitLinkCommentEvent("commentLiked", populatedLike);

    return sendSuccess(
      res,
      201,
      "Comment liked successfully.",
      formatLikeComment(populatedLike._doc)
    );
  } catch (error) {
    next(error);
  }
};

// Controller to unlike a comment
export const unlikeComment = async (req, res, next) => {
  try {
    const { commentId } = req.body;
    const userId = req.user?._id;

    // Validate Comment ID
    if (!commentId) {
      return sendError(res, 400, "Comment ID is required.");
    }
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return sendError(res, 400, "Invalid Comment ID format.");
    }
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return sendError(res, 404, "Comment not found.");
    }

    // Find and remove the like
    const deletedLike = await LikeComment.findOneAndDelete({
      commentId,
      userId,
    });
    if (!deletedLike) {
      return sendError(res, 404, "You have not liked this comment.");
    }

    // Ensure likes count doesn't go below zero
    if (comment.likes > 0) {
      comment.likes -= 1;
      await comment.save();
    }

    const populatedComment = await Comment.findById(comment._id)
      .populate("userId", "name avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content");

    // Emit event for real-time update
    emitCommentEvent("commentUpdated", populatedComment);

    emitLinkCommentEvent("commentUnliked", commentId);

    return sendSuccess(res, 200, "Comment unliked successfully.");
  } catch (error) {
    next(error);
  }
};

export const getLikedComments = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      commentId,
    } = req.query;

    const skip = (page - 1) * limit;
    const query = { userId };

    // If filtering by commentId, add it to the query
    if (commentId) {
      query.commentId = commentId;
    }

    // Fetch liked comments with pagination and sorting
    const likedComments = await LikeComment.find(query)
      .populate(
        "commentId",
        "commentId userId content parentId likes status createdAt"
      )
      .populate("userId", "name avatar")
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await LikeComment.countDocuments(query);

    return sendSuccess(res, 200, "Liked comments fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: likedComments.map(formatLikeComment),
    });
  } catch (error) {
    next(error);
  }
};
