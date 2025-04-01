import mongoose from "mongoose";
import Save from "../models/save.model.js";
import Article from "../models/article.model.js";
import { sendSuccess, sendError, formatSave } from "../utils/response.js";
import { emitSaveEvent } from "../utils/socketioFunctions.js";

export const saveArticle = async (req, res, next) => {
  try {
    const { articleId } = req.body;
    const userId = req.user?._id;

    // Article ID
    if (!articleId) {
      return sendError(res, 400, "Article ID is required.");
    }

    if (!mongoose.Types.ObjectId.isValid(articleId)) {
      return sendError(res, 400, "Invalid Article ID format.");
    }
    const article = await Article.findById(articleId);
    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    // Check for already save
    const alreadySaved = await Save.findOne({ articleId, userId });
    if (alreadySaved) {
      return sendError(res, 400, "Article already save.");
    }

    // New save
    const savedArticle = new Save({ articleId, userId });
    await savedArticle.save();

    // Populate save
    const populatedSave = await Save.findById(savedArticle._id)
      .populate("articleId", "articleId title")
      .populate("userId", "name avatar");

    // Socket event
    emitSaveEvent("articleSaved", populatedSave);

    return sendSuccess(
      res,
      201,
      "Article saved successfully",
      formatSave(populatedSave._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const unsaveArticle = async (req, res, next) => {
  try {
    const { articleId } = req.body;
    const userId = req.user._id;

    // Article ID
    if (!articleId) {
      return sendError(res, 400, "Article ID is required.");
    }

    if (!mongoose.Types.ObjectId.isValid(articleId)) {
      return sendError(res, 400, "Invalid Article ID format.");
    }
    const article = await Article.findById(articleId);
    if (!article) {
      return sendError(res, 404, "Article not found.");
    }

    // Unsaved
    const deleted = await Save.findOneAndDelete({ articleId, userId });
    if (!deleted) {
      return sendError(res, 404, "Article not found in saved list");
    }

    // Socket event
    emitSaveEvent("articleUnsaved", articleId);

    return sendSuccess(res, 200, "Article unsaved successfully");
  } catch (error) {
    next(error);
  }
};

export const getSavedArticles = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      articleId,
    } = req.query;

    const skip = (page - 1) * limit;
    const query = { userId };

    // If search query is provided, filter by article title
    if (articleId) {
      query.articleId = articleId;
    }

    // Fetch saved articles with pagination and sorting
    const savedArticles = await Save.find(query)
      .populate(
        "articleId",
        "articleId categoryId title tags thumbnail views createdAt"
      )
      .populate("userId", "name avatar")
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Save.countDocuments(query);

    return sendSuccess(res, 200, "Saved articles fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: savedArticles.map(formatSave),
    });
  } catch (error) {
    next(error);
  }
};

// Done
