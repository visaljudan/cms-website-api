import mongoose from "mongoose";
import Article from "../models/article.model.js";
// import slugify from "slugify";
import { emitArticleEvent } from "../utils/socketioFunctions.js";
import { sendError, sendSuccess } from "../utils/response.js";

/**
 * @swagger
 * /api/v1/articles:
 *   post:
 *     summary: Create a new article
 *     tags: [Articles]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - categoryId
 *               - title
 *               - content
 *               - thumbnail
 *             properties:
 *               userId:
 *                 type: string
 *                 description: User's ID
 *               categoryId:
 *                 type: string
 *                 description: Category's ID
 *               title:
 *                 type: string
 *                 description: Article title
 *               content:
 *                 type: string
 *                 description: Article content
 *               excerpt:
 *                 type: string
 *                 description: Short summary of the article
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: List of tags
 *               thumbnail:
 *                 type: string
 *                 description: URL of the article thumbnail
 *               status:
 *                 type: string
 *                 enum: [draft, published, archived]
 *               isFeatured:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Article created successfully
 *       400:
 *         description: Bad request
 *       409:
 *         description: Article title already exists
 */
export const createArticle = async (req, res, next) => {
  try {
    const {
      categoryId,
      title,
      content,
      excerpt,
      tags,
      thumbnail,
      status,
      isFeatured,
    } = req.body;
    const userId = req.user._id;

    if (!title) {
      return sendError(res, 400, "Title is required to create an article");
    }

    if (!content) {
      return sendError(res, 400, "Content is required to create an article");
    }

    if (!thumbnail) {
      return sendError(res, 400, "Thumbnail is required to create an article");
    }

    if (!tags) {
      return sendError(
        res,
        400,
        "Tag is required to create an article at less one"
      );
    }

    if (!userId || !categoryId) {
      return sendError(
        res,
        400,
        "User ID and Category ID are required to create an article"
      );
    }

    if (status && !["draft", "published", "archived"].includes(status)) {
      return sendError(
        res,
        400,
        "Status must be 'draft', 'published', or 'archived'"
      );
    }

    const lastArticle = await Article.findOne()
      .sort({ articleId: -1 })
      .select("articleId");
    const newArticleId = lastArticle ? lastArticle.articleId + 1 : 1;

    const newArticleStatus = status || "draft";

    const article = new Article({
      articleId: newArticleId,
      userId,
      categoryId,
      title,
      content,
      excerpt,
      tags,
      thumbnail,
      status: newArticleStatus,
      isFeatured: isFeatured || false,
      publishedAt: newArticleStatus === "published" ? new Date() : null,
    });

    await article.save();

    emitArticleEvent("articleCreated", article);

    return sendSuccess(res, 201, "Article created successfully", article);
  } catch (error) {
    next(error);
  }
};

/**
 * @swagger
 * /api/v1/articles:
 *   get:
 *     summary: Get a list of articles
 *     description: Fetch a list of articles with pagination, sorting, and search options.
 *     tags:
 *       - Articles
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of articles per page
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           default: createdAt
 *         description: Field to sort the articles by
 *       - in: query
 *         name: order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sorting order (ascending or descending)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search query to filter articles by title, slug, content, or tags
 *     responses:
 *       200:
 *         description: A list of articles
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 total:
 *                   type: integer
 *                   description: Total number of articles
 *                 page:
 *                   type: integer
 *                   description: Current page number
 *                 limit:
 *                   type: integer
 *                   description: Number of articles per page
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         description: Article ID
 *                       title:
 *                         type: string
 *                         description: Title of the article
 *                       slug:
 *                         type: string
 *                         description: Slug of the article
 *                       content:
 *                         type: string
 *                         description: Content of the article
 *                       tags:
 *                         type: array
 *                         items:
 *                           type: string
 *                         description: Tags associated with the article
 *                       userId:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             description: User ID of the author
 *                           name:
 *                             type: string
 *                             description: Name of the author
 *                       categoryId:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             description: Category ID
 *                           name:
 *                             type: string
 *                             description: Name of the category
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         description: Date and time when the article was created
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         description: Date and time when the article was last updated
 *       500:
 *         description: Internal server error
 */

export const getArticles = async (req, res, next) => {
  try {
    const categoryId = req.query.categoryId || req.params.categoryId;
    const userId = req.query.userId || req.params.userId;
    const status = req.query.status || req.params.status;

    if (categoryId && !mongoose.Types.ObjectId.isValid(categoryId)) {
      return sendError(res, 400, "Invalid categoryId");
    }

    if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
      return sendError(res, 400, "Invalid userId");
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

    if (categoryId) {
      query.categoryId = new mongoose.Types.ObjectId(categoryId);
    }

    if (userId) {
      query.userId = new mongoose.Types.ObjectId(userId);
    }

    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { title: { $regex: new RegExp(search, "i") } },
        { content: { $regex: new RegExp(search, "i") } },
        { tags: { $regex: new RegExp(search, "i") } },
      ];
    }

    const articles = await Article.find(query)
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit))
      .populate("userId", "name username avatar")
      .populate("categoryId", "name");

    const total = await Article.countDocuments(query);

    return sendSuccess(res, 200, "Articles fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: articles,
    });
  } catch (error) {
    console.error(error); // Log the error
    next(error);
  }
};

export const getArticle = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid article ID format");
    }

    const article = await Article.findById(id);
    if (!article) {
      return sendError(res, 404, "Article not found");
    }

    const populateArticle = await Article.findById(article._id)
      .populate("userId", "name avatar")
      .populate("categoryId", "name");

    return sendSuccess(
      res,
      200,
      "Article details fetched successfully",
      populateArticle
    );
  } catch (error) {
    next(error);
  }
};

export const updateArticle = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      categoryId,
      title,
      content,
      excerpt,
      tags,
      thumbnail,
      status,
      isFeatured,
      slug,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid article ID format.");
    }

    const article = await Article.findById(id);
    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    // Check for duplicate slug
    if (slug && slug !== article.slug) {
      const existingSlug = await Article.findOne({ slug });
      if (existingSlug) {
        return sendError(res, 409, "Slug already exists.");
      }
      article.slug = slug;
    }

    // Update fields if provided
    if (title) {
      article.title = title;
    }

    if (content) {
      article.content = content;
    }

    if (excerpt) {
      article.excerpt = excerpt;
    }

    if (thumbnail) {
      article.thumbnail = thumbnail;
    }

    if (status) {
      article.status = status;
    }

    if (typeof isFeatured === "boolean") {
      article.isFeatured = isFeatured;
    }

    if (tags) {
      article.tags = tags;
    }

    if (categoryId) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return sendError(res, 400, "Invalid category ID format.");
      }
      article.categoryId = categoryId;
    }

    await article.save();

    const populatedArticle = await Article.findById(article._id)
      .populate("categoryId", "name slug")
      .populate("userId", "name username avatar");

    return sendSuccess(
      res,
      200,
      "Article updated successfully",
      populatedArticle
    );
  } catch (error) {
    next(error);
  }
};

export const deleteArticle = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if the article exists
    const article = await Article.findById(id);
    if (!article) {
      return sendError(res, 404, "Article not found");
    }

    // Delete the article
    await Article.findByIdAndDelete(id);

    emitArticleEvent("articleDeleted", id);

    return sendSuccess(res, 200, "Article deleted successfully");
  } catch (error) {
    next(error);
  }
};
