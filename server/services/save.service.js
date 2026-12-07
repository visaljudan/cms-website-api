import { ConflictError, NotFoundError } from "../core/errors.js";
import { toSaveDto } from "../mappers/editorial.mapper.js";
import Article from "../models/article.model.js";
import Save from "../models/save.model.js";
import { buildPagination, buildSort } from "../utils/query.js";
import { emitSaveEvent } from "../utils/socketioFunctions.js";

const ALLOWED_SORT_FIELDS = ["createdAt"];

export const saveArticleRecord = async (articleId, userId) => {
  const article = await Article.findById(articleId).select("_id status userId").lean();
  if (
    !article ||
    (article.status !== "published" && article.userId.toString() !== userId.toString())
  ) {
    throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
  }

  let saved;
  try {
    saved = await Save.create({ articleId, userId });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ConflictError("Article is already saved.", "ARTICLE_ALREADY_SAVED");
    }
    throw error;
  }

  const populated = await Save.findById(saved._id)
    .populate("articleId", "articleId title thumbnail")
    .populate("userId", "name username avatar")
    .lean();

  const dto = toSaveDto(populated);
  emitSaveEvent("articleSaved", dto, userId.toString());
  return dto;
};

export const unsaveArticleRecord = async (articleId, userId) => {
  // Allow unsaving even if the referenced article was previously deleted
  const deleted = await Save.findOneAndDelete({ articleId, userId });
  if (!deleted) {
    throw new NotFoundError("Article not found in saved list.", "SAVE_NOT_FOUND");
  }

  emitSaveEvent("articleUnsaved", articleId.toString(), userId.toString());
};

export const listSavedArticles = async ({ page, limit, sort, order, articleId }, userId) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = { userId };

  if (articleId) {
    filter.articleId = articleId;
  }

  const [saves, total] = await Promise.all([
    Save.find(filter)
      .populate("articleId", "articleId categoryId title tags thumbnail views createdAt")
      .populate("userId", "name username avatar")
      .sort(sortObj)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Save.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: saves.map(toSaveDto),
  };
};
