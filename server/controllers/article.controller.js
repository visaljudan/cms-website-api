import {
  createArticleRecord,
  deleteArticleRecord,
  getArticleByIdOrNumber,
  listArticles,
  updateArticleRecord,
} from "../services/article.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

const extractActor = (req) =>
  req.user ? { userId: req.user._id, roleSlug: req.role?.slug || null } : null;

export const createArticle = asyncHandler(async (req, res) => {
  const article = await createArticleRecord(req.body, {
    userId: req.user._id,
    roleSlug: req.role?.slug || null,
  });
  return sendSuccess(res, 201, "Article created successfully", article);
});

export const getArticles = asyncHandler(async (req, res) => {
  const result = await listArticles(req.query, extractActor(req));
  return sendSuccess(res, 200, "Articles fetched successfully", result);
});

export const getArticle = asyncHandler(async (req, res) => {
  const article = await getArticleByIdOrNumber(req.params.id, extractActor(req));
  return sendSuccess(res, 200, "Article details fetched successfully.", article);
});

export const updateArticle = asyncHandler(async (req, res) => {
  const article = await updateArticleRecord(req.targetArticle, req.body);
  return sendSuccess(res, 200, "Article updated successfully", article);
});

export const deleteArticle = asyncHandler(async (req, res) => {
  await deleteArticleRecord(req.targetArticle);
  return sendSuccess(res, 200, "Article deleted successfully.");
});
