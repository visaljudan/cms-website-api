import { BadRequestError, NotFoundError } from "../core/errors.js";
import { toCommentDto } from "../mappers/editorial.mapper.js";
import Article from "../models/article.model.js";
import Comment from "../models/comment.model.js";
import LikeComment from "../models/likeComment.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitCommentEvent } from "../utils/socketioFunctions.js";

const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "likes"];

const populateCommentById = (commentId) =>
  Comment.findById(commentId)
    .populate("userId", "name username avatar")
    .populate("articleId", "articleId title")
    .populate("parentId", "articleId userId content")
    .lean();

export const createCommentRecord = async ({ articleId, parentId, content }, userId) => {
  const article = await Article.findById(articleId).select("_id status").lean();
  if (!article) {
    throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
  }
  if (article.status !== "published") {
    throw new BadRequestError("Cannot comment on an unpublished article.", "ARTICLE_NOT_PUBLISHED");
  }

  if (parentId) {
    const parentComment = await Comment.findById(parentId).select("_id articleId").lean();
    if (!parentComment) {
      throw new NotFoundError("Parent comment not found.", "PARENT_COMMENT_NOT_FOUND");
    }
    if (parentComment.articleId.toString() !== articleId.toString()) {
      throw new BadRequestError(
        "Parent comment does not belong to the specified article.",
        "PARENT_COMMENT_ARTICLE_MISMATCH"
      );
    }
  }

  const created = await Comment.create({
    articleId,
    userId,
    parentId: parentId || null,
    content,
  });

  const populated = await populateCommentById(created._id);
  const dto = toCommentDto(populated);

  emitCommentEvent("commentCreated", dto);
  return dto;
};

export const listComments = async ({
  page,
  limit,
  sort,
  order,
  search,
  articleId,
  authorId,
  userId,
  parentId,
}) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  if (authorId) {
    const authoredArticles = await Article.find({ userId: authorId }).select("_id").lean();
    const authoredArticleIds = authoredArticles.map((a) => a._id);
    if (authoredArticleIds.length === 0) {
      return { total: 0, page: pagination.page, limit: pagination.limit, data: [] };
    }
    if (articleId) {
      const ownsArticle = authoredArticleIds.some((id) => id.toString() === articleId.toString());
      if (!ownsArticle) {
        return { total: 0, page: pagination.page, limit: pagination.limit, data: [] };
      }
      filter.articleId = articleId;
    } else {
      filter.articleId = { $in: authoredArticleIds };
    }
  } else if (articleId) {
    filter.articleId = articleId;
  }

  if (userId) filter.userId = userId;
  if (parentId) filter.parentId = parentId;

  if (search) {
    filter.content = { $regex: new RegExp(escapeRegex(search), "i") };
  }

  const [comments, total] = await Promise.all([
    Comment.find(filter)
      .populate("userId", "name username avatar")
      .populate("articleId", "articleId title")
      .populate("parentId", "articleId userId content")
      .sort(sortObj)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Comment.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: comments.map(toCommentDto),
  };
};

export const getCommentById = async (id) => {
  const comment = await populateCommentById(id);
  if (!comment) {
    throw new NotFoundError("Comment not found.", "COMMENT_NOT_FOUND");
  }
  return toCommentDto(comment);
};

export const updateCommentRecord = async (comment, { content }) => {
  comment.content = content;
  await comment.save();

  const populated = await populateCommentById(comment._id);
  const dto = toCommentDto(populated);

  emitCommentEvent("commentUpdated", dto);
  return dto;
};

export const deleteCommentRecord = async (comment) => {
  const commentId = comment._id;

  // Gather direct & nested child replies so no orphans remain
  const idsToDelete = [commentId];
  let frontier = [commentId];
  while (frontier.length > 0) {
    const children = await Comment.find({ parentId: { $in: frontier } })
      .select("_id")
      .lean();
    frontier = children.map((c) => c._id);
    idsToDelete.push(...frontier);
  }

  await Promise.all([
    Comment.deleteMany({ _id: { $in: idsToDelete } }),
    LikeComment.deleteMany({ commentId: { $in: idsToDelete } }),
  ]);

  emitCommentEvent("commentDeleted", commentId.toString());
};
