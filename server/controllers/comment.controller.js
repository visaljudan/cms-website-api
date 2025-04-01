import mongoose from "mongoose";
import Comment from "../models/comment.model.js";
import Article from "../models/article.model.js";
import { formatComment, sendError, sendSuccess } from "../utils/response.js";
import { emitCommentEvent } from "../utils/socketioFunctions.js";

export const createComment = async (req, res, next) => {
  try {
    const { articleId, parentId, content } = req.body;
    const userId = req.user._id;

    // Article ID
    if (!mongoose.Types.ObjectId.isValid(articleId)) {
      return sendError(res, 400, "Invalid Article ID format.");
    }
    const article = await Article.findById(articleId);
    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    // Content
    if (!content) {
      return sendError(res, 400, "Content is required to create a comment.");
    }

    // New comment
    const newComment = new Comment({
      articleId,
      userId,
      parentId,
      content,
    });
    await newComment.save();

    // Populate comment
    const populatedComment = await Comment.findById(newComment._id)
      .populate("userId", "name avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content");

    // Socket event
    emitCommentEvent("commentCreated", populatedComment);

    return sendSuccess(
      res,
      201,
      "Comment created successfully.",
      formatComment(newComment._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const getComments = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
      articleId,
      userId,
      parentId,
    } = req.query;

    // Article Id
    if (articleId && !mongoose.Types.ObjectId.isValid(articleId)) {
      return sendError(res, 400, "Invalid Article ID format.");
    }

    // User Id
    if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
      return sendError(res, 400, "Invalid User ID format.");
    }

    // Parent Id
    if (parentId && !mongoose.Types.ObjectId.isValid(parentId)) {
      return sendError(res, 400, "Invalid Parent ID format.");
    }

    const skip = (page - 1) * limit;
    const query = {};

    if (search) {
      query.$or = [{ content: { $regex: new RegExp(search, "i") } }];
    }

    if (articleId) {
      query.articleId = articleId;
    }

    if (userId) {
      query.userId = userId;
    }

    if (parentId) {
      query.parentId = parentId;
    }

    const comments = await Comment.find(query)
      .populate("userId", "name avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content")
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Comment.countDocuments(query);

    return sendSuccess(res, 200, "Comments fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: comments.map(formatComment),
    });
  } catch (error) {
    next(error);
  }
};

export const getComment = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Comment
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Comment ID format.");
    }
    const comment = await Comment.findById(id);
    if (!comment) {
      return sendError(res, 404, "Comment not found.");
    }

    const populatedComment = await Comment.findById(comment._id)
      .populate("userId", "name avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content");

    return sendSuccess(
      res,
      200,
      "Comment fetched successfully.",
      formatComment(populatedComment._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const updateComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    // Comment ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Comment ID format.");
    }
    const comment = await Comment.findById(id);
    if (!comment) {
      return sendError(res, 404, "Comment not found.");
    }

    // Content
    comment.content = content || comment.content;

    // Update comment
    await comment.save();

    // Populate
    const populatedComment = await Comment.findById(comment._id)
      .populate("userId", "name avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content");

    // Socket event
    emitCommentEvent("commentUpdated", populatedComment);

    return sendSuccess(
      res,
      200,
      "Comment updated successfully",
      formatComment(populatedComment._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Comment
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid comment ID");
    }
    const comment = await Comment.findByIdAndDelete(id);
    if (!comment) {
      return sendError(res, 404, "Comment not found");
    }

    // Socket event
    emitCommentEvent("commentDeleted", id);

    return sendSuccess(res, 200, "Comment deleted successfully");
  } catch (error) {
    next(error);
  }
};

// Done
