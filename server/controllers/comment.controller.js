import mongoose from "mongoose";
import Comment from "../models/comment.model.js";
import Article from "../models/article.model.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { emitCommentEvent } from "../utils/socketioFunctions.js";

/**
 * @swagger
 * tags:
 *   name: Comments
 *   description: API endpoints for managing comments
 */

/**
 * @swagger
 * /api/v1/comments:
 *   post:
 *     summary: Create a new comment
 *     tags: [Comments]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - articleId
 *               - content
 *             properties:
 *               articleId:
 *                 type: string
 *                 description: The ID of the article to comment on.
 *               parentId:
 *                 type: string
 *                 description: The ID of the parent comment (for replies).
 *               content:
 *                 type: string
 *                 description: The comment text.
 *     responses:
 *       201:
 *         description: Comment created successfully.
 *       400:
 *         description: Validation error.
 *       404:
 *         description: Article not found.
 */
export const createComment = async (req, res, next) => {
  try {
    const { articleId, parentId, content } = req.body;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(articleId)) {
      return sendError(res, 400, "Invalid article ID");
    }

    const article = await Article.findById(articleId);
    if (!article) {
      return sendError(res, 404, "Article not found");
    }

    const newComment = new Comment({ articleId, userId, parentId, content });
    await newComment.save();
    const populatedComment = await Comment.findById(newComment._id)
      .populate("userId", "name username avatar")
      .populate("articleId", "title");

    emitCommentEvent("commentCreated", populatedComment);

    return sendSuccess(res, 201, "Comment created successfully", newComment);
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/comments:
 *   get:
 *     summary: Get a list of comments with pagination, sorting, and filtering.
 *     tags: [Comments]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number for pagination.
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of comments per page.
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           default: "createdAt"
 *         description: Sort field (e.g., createdAt).
 *       - in: query
 *         name: order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: "desc"
 *         description: Sorting order (ascending or descending).
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search comments by content.
 *       - in: query
 *         name: articleId
 *         schema:
 *           type: string
 *         description: Filter comments by article ID.
 *     responses:
 *       200:
 *         description: Successfully fetched comments.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 limit:
 *                   type: integer
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                       content:
 *                         type: string
 *                       userId:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                           name:
 *                             type: string
 *                           username:
 *                             type: string
 *                           avatar:
 *                             type: string
 *                       articleId:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                           title:
 *                             type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *       500:
 *         description: Internal server error.
 */

export const getComments = async (req, res, next) => {
  try {
    const articleId = req.query.articleId || req.params.articleId;

    // Only validate articleId if it is provided
    if (articleId && !mongoose.Types.ObjectId.isValid(articleId)) {
      return sendError(res, 400, "Invalid articleId");
    }

    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
    } = req.query;

    const skip = (page - 1) * limit;
    const query = {};

    if (articleId) {
      query.articleId = new mongoose.Types.ObjectId(articleId);
    }

    if (search) {
      query.$or = [{ content: { $regex: new RegExp(search, "i") } }];
    }

    const comments = await Comment.find(query)
      .populate("userId", "name username avatar")
      .populate("articleId", "title")
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Comment.countDocuments(query);

    return sendSuccess(res, 200, "Comments fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: comments,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/comments/{id}:
 *   get:
 *     summary: Get a single comment by ID
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The comment ID.
 *     responses:
 *       200:
 *         description: Comment details.
 *       404:
 *         description: Comment not found.
 */

export const getComment = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid comment ID");
    }

    const comment = await Comment.findById(id).populate(
      "userId",
      "name username avatar"
    );
    if (!comment) {
      return sendError(res, 404, "Comment not found");
    }

    return sendSuccess(res, 200, "Comment fetched successfully", comment);
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/comments/{id}:
 *   put:
 *     summary: Update a comment
 *     tags: [Comments]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The comment ID.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               content:
 *                 type: string
 *                 description: The updated comment content.
 *     responses:
 *       200:
 *         description: Comment updated successfully.
 *       404:
 *         description: Comment not found.
 */
export const updateComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid comment ID");
    }

    const comment = await Comment.findById(id);

    if (!comment) {
      return sendError(res, 404, "Comment not found");
    }

    if (comment.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, "Unauthorized to edit this comment");
    }

    comment.content = content || comment.content;
    await comment.save();

    return sendSuccess(res, 200, "Comment updated successfully", comment);
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/comments/{id}:
 *   delete:
 *     summary: Delete a comment
 *     tags: [Comments]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The comment ID.
 *     responses:
 *       200:
 *         description: Comment deleted successfully.
 *       404:
 *         description: Comment not found.
 */
export const deleteComment = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid comment ID");
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return sendError(res, 404, "Comment not found");
    }

    // if (comment.userId.toString() !== req.user._id.toString()) {
    //   return sendError(res, 403, "Unauthorized to delete this comment");
    // }

    await comment.deleteOne();

    emitCommentEvent("commentDeleted", id);

    return sendSuccess(res, 200, "Comment deleted successfully");
  } catch (error) {
    next(error);
  }
};
