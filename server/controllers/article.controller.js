import mongoose from "mongoose";
import Article from "../models/article.model.js";
import Category from "../models/category.model.js";
import { formatArticle, sendError, sendSuccess } from "../utils/response.js";
import { emitArticleEvent } from "../utils/socketioFunctions.js";
import User from "../models/user.model.js";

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

    console.log(excerpt);
    // Category ID
    if (!categoryId) {
      return sendError(res, 400, "Title is required.");
    }
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return sendError(res, 400, "Invalid Category ID format.");
    }
    const category = await Category.findById(categoryId);
    if (!category) {
      return sendError(res, 404, "Category not found.");
    }

    // Title
    if (!title) {
      return sendError(res, 400, "Title is required");
    }

    // Content
    if (!content) {
      return sendError(res, 400, "Content is required.");
    }

    // Excerpt
    if (!excerpt) {
      return sendError(res, 400, "Excerpt is required.");
    }

    // Tags
    if (!tags) {
      return sendError(res, 400, "Tag is required at less one");
    }

    // Thumbnail
    if (!thumbnail) {
      return sendError(res, 400, "Thumbnail is required.");
    }

    // Status
    if (status && !["draft", "published", "archived"].includes(status)) {
      return sendError(
        res,
        400,
        "Status must be 'draft', 'published', or 'archived'."
      );
    }
    const newArticleStatus = status || "draft";

    // Article ID
    const lastArticle = await Article.findOne()
      .sort({ articleId: -1 })
      .select("articleId");
    const newArticleId = lastArticle ? lastArticle.articleId + 1 : 1;

    // Is Feature
    const newArticleIsFeatured = isFeatured || false;

    // New Article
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
      isFeatured: newArticleIsFeatured,
      publishedAt: newArticleStatus === "published" ? new Date() : null,
    });
    await article.save();

    // **Increment User's Article Count**
    await User.findByIdAndUpdate(userId, { $inc: { articleCount: 1 } });

    // **Increment Category Article Count**
    await Category.findByIdAndUpdate(categoryId, { $inc: { articleCount: 1 } });

    const populatedArticle = await Article.findById(article._id)
      .populate("userId", "name avatar")
      .populate("categoryId", "name slug");

    // Socket event
    emitArticleEvent("articleCreated", populatedArticle);

    return sendSuccess(
      res,
      201,
      "Article created successfully",
      formatArticle(populatedArticle._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const getArticles = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
      articleId,
      userId,
      categoryId,
      categorySlug,
      status,
    } = req.query;

    // User ID
    if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
      return sendError(res, 400, "Invalid User ID format.");
    }

    // Category ID
    if (categoryId && !mongoose.Types.ObjectId.isValid(categoryId)) {
      return sendError(res, 400, "Invalid Category ID format.");
    }

    const skip = (page - 1) * limit;
    const query = {};

    if (search) {
      query.$or = [
        { title: { $regex: new RegExp(search, "i") } },
        { content: { $regex: new RegExp(search, "i") } },
        { tags: { $regex: new RegExp(search, "i") } },
      ];
    }

    if (articleId) {
      query.articleId = articleId;
    }

    if (userId) {
      query.userId = userId;
    }

    if (categoryId) {
      query.categoryId = categoryId;
    }

    if (categorySlug) {
      const category = await Category.findOne({ slug: categorySlug });
      console.log(category);
      if (!category) {
        return sendError(res, 404, "Category not found");
      }
      query.categoryId = category._id;
    }

    if (status) {
      query.status = status;
    }

    const articles = await Article.find(query)
      .populate("userId", "name avatar")
      .populate("categoryId", "name slug")
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Article.countDocuments(query);

    return sendSuccess(res, 200, "Articles fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: articles.map(formatArticle),
    });
  } catch (error) {
    next(error);
  }
};

export const getArticle = async (req, res, next) => {
  try {
    const { id } = req.params;

    let article;

    if (mongoose.Types.ObjectId.isValid(id)) {
      article = await Article.findById(id);
    }

    if (!article) {
      article = await Article.findOne({ articleId: id });
    }

    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    const populateArticle = await Article.findById(article._id)
      .populate("userId", "name avatar")
      .populate("categoryId", "name slug");

    return sendSuccess(
      res,
      200,
      "Article details fetched successfully.",
      formatArticle(populateArticle._doc)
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
    } = req.body;

    // Article ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Article ID format.");
    }
    const article = await Article.findById(id);
    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    // Category ID
    if (categoryId) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return sendError(res, 400, "Invalid Category ID format.");
      }
      const category = await Category.findById(categoryId);
      if (!category) {
        return sendError(res, 404, "Category not found.");
      }
      article.categoryId = categoryId;
    }

    // Title
    if (title) {
      article.title = title;
    }

    // Content
    if (content) {
      article.content = content;
    }

    // Except
    if (excerpt) {
      article.excerpt = excerpt;
    }

    // Tags
    if (tags) {
      article.tags = tags;
    }

    // Thumbnail
    if (thumbnail) {
      article.thumbnail = thumbnail;
    }

    // Status
    if (status && !["draft", "published", "archived"].includes(status)) {
      return sendError(
        res,
        400,
        "Status must be 'draft', 'published', or 'archived'."
      );
    }
    if (status) {
      article.status = status;
    }

    // Is Feature
    if (typeof isFeatured === "boolean") {
      article.isFeatured = isFeatured;
    }

    // Update article
    await article.save();

    //Populate
    const populatedArticle = await Article.findById(article._id)
      .populate("categoryId", "name slug")
      .populate("userId", "name username avatar");

    // Socket Event
    emitArticleEvent("articleUpdated", populatedArticle);

    return sendSuccess(
      res,
      200,
      "Article updated successfully",
      formatArticle(populatedArticle._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const deleteArticle = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Article ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Article ID format.");
    }
    const article = await Article.findByIdAndDelete(id);
    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    // **Decrement the article count in User**
    await User.findByIdAndUpdate(article.userId, {
      $inc: { articleCount: -1 },
    });

    // **Decrement the article count in Category**
    await Category.findByIdAndUpdate(article.categoryId, {
      $inc: { articleCount: -1 },
    });

    // Socket event
    emitArticleEvent("articleDeleted", id);

    return sendSuccess(res, 200, "Article deleted successfully.");
  } catch (error) {
    next(error);
  }
};

// Done
