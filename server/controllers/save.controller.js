import {
  listSavedArticles,
  saveArticleRecord,
  unsaveArticleRecord,
} from "../services/save.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const saveArticle = asyncHandler(async (req, res) => {
  const saved = await saveArticleRecord(req.body.articleId, req.user._id);
  return sendSuccess(res, 201, "Article saved successfully", saved);
});

export const unsaveArticle = asyncHandler(async (req, res) => {
  const articleId = req.params.articleId || req.body.articleId;
  await unsaveArticleRecord(articleId, req.user._id);
  return sendSuccess(res, 200, "Article unsaved successfully");
});

export const getSavedArticles = asyncHandler(async (req, res) => {
  const result = await listSavedArticles(req.query, req.user._id);
  return sendSuccess(res, 200, "Saved articles fetched successfully", result);
});
