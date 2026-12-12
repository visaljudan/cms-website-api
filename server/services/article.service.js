import { NotFoundError } from "../core/errors.js";
import { toArticleDto } from "../mappers/editorial.mapper.js";
import Article from "../models/article.model.js";
import ArticleTracking from "../models/articleTracking.model.js";
import Category from "../models/category.model.js";
import Comment from "../models/comment.model.js";
import Counter from "../models/counter.model.js";
import LikeComment from "../models/likeComment.model.js";
import Save from "../models/save.model.js";
import User from "../models/user.model.js";
import { buildPagination, buildSort, escapeRegex, isValidObjectId } from "../utils/query.js";
import { emitArticleEvent } from "../utils/socketioFunctions.js";
import { deleteImageKitFileSafe } from "./media.service.js";

const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "publishedAt",
  "articleId",
  "title",
  "views",
  "likes",
  "shares",
];

const getNextArticleId = async () => {
  const existingCounter = await Counter.findById("articleId").lean();
  let minSeed = 0;
  if (!existingCounter) {
    const lastArticle = await Article.findOne().sort({ articleId: -1 }).select("articleId").lean();
    minSeed = lastArticle?.articleId || 0;
  }
  return Counter.getNextSequence("articleId", minSeed);
};

export const createArticleRecord = async (payload, actor) => {
  const {
    categoryId,
    title,
    content,
    excerpt,
    tags,
    thumbnail,
    thumbnailFileId,
    status,
    isFeatured,
  } = payload;

  const category = await Category.findById(categoryId).select("_id").lean();
  if (!category) {
    throw new NotFoundError("Category not found.", "CATEGORY_NOT_FOUND");
  }

  const nextArticleId = await getNextArticleId();
  const articleStatus = status || "draft";

  const article = await Article.create({
    articleId: nextArticleId,
    userId: actor.userId,
    categoryId,
    title,
    content,
    excerpt,
    tags,
    thumbnail,
    thumbnailFileId: thumbnailFileId || null,
    status: articleStatus,
    isFeatured: Boolean(isFeatured),
    publishedAt: articleStatus === "published" ? new Date() : null,
  });

  // Update accurate denormalized counters (`totalArticle`, NOT `articleCount`)
  await Promise.all([
    User.findByIdAndUpdate(actor.userId, { $inc: { totalArticle: 1 } }),
    Category.findByIdAndUpdate(categoryId, { $inc: { totalArticle: 1 } }),
  ]);

  const populated = await Article.findById(article._id)
    .populate("userId", "name username avatar")
    .populate("categoryId", "name slug")
    .lean();

  const dto = toArticleDto(populated);
  emitArticleEvent("articleCreated", dto, dto.status === "published");
  return dto;
};

export const listArticles = async (queryParams, actor = null) => {
  const {
    page,
    limit,
    sort,
    order,
    search,
    articleId,
    userId,
    categoryId,
    categorySlug,
    status,
    isFeatured,
    filter: dateFilter,
    publishedAfter,
  } = queryParams;

  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  const isPrivileged = Boolean(actor?.roleSlug && ["admin", "editor"].includes(actor.roleSlug));
  const isAuthor = Boolean(actor?.roleSlug === "author" && actor?.userId);

  if (articleId !== undefined) filter.articleId = articleId;
  if (userId) filter.userId = userId;
  if (categoryId) filter.categoryId = categoryId;
  if (isFeatured !== undefined) filter.isFeatured = isFeatured === "true";

  if (publishedAfter) {
    filter.createdAt = { $gte: publishedAfter };
  } else if (dateFilter) {
    const now = new Date();
    let start = null;
    if (dateFilter === "thisMonth") {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (dateFilter === "thisWeek") {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (dateFilter === "today") {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    if (start) {
      filter.createdAt = { $gte: start };
    }
  }

  if (categorySlug) {
    const category = await Category.findOne({ slug: categorySlug }).select("_id").lean();
    if (!category) {
      throw new NotFoundError("Category not found.", "CATEGORY_NOT_FOUND");
    }
    filter.categoryId = category._id;
  }

  // Enforce editorial visibility rules
  if (isPrivileged) {
    if (status) filter.status = status;
  } else if (isAuthor) {
    if (status === "published") {
      filter.status = "published";
    } else if (status) {
      // Authors can filter non-published statuses ONLY for their own articles
      filter.status = status;
      filter.userId = actor.userId;
    } else if (!userId || userId.toString() === actor.userId.toString()) {
      filter.$and = [
        {
          $or: [{ status: "published" }, { userId: actor.userId }],
        },
      ];
    } else {
      filter.status = "published";
    }
  } else {
    filter.status = "published";
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    const searchCond = {
      $or: [
        { title: safeRegex },
        { content: safeRegex },
        { excerpt: safeRegex },
        { tags: safeRegex },
      ],
    };
    if (filter.$and) {
      filter.$and.push(searchCond);
    } else {
      filter.$or = searchCond.$or;
    }
  }

  const [articles, total] = await Promise.all([
    Article.find(filter)
      .populate("userId", "name username avatar")
      .populate("categoryId", "name slug")
      .sort(sortObj)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Article.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: articles.map(toArticleDto),
  };
};

export const getArticleByIdOrNumber = async (idOrNumber, actor = null) => {
  let lookup = null;

  if (isValidObjectId(idOrNumber)) {
    lookup = { _id: idOrNumber };
  } else if (/^\d+$/.test(idOrNumber)) {
    lookup = { articleId: Number(idOrNumber) };
  } else {
    throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
  }

  const article = await Article.findOne(lookup)
    .populate("userId", "name username avatar")
    .populate("categoryId", "name slug")
    .lean();

  if (!article) {
    throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
  }

  if (article.status !== "published") {
    const isPrivileged = Boolean(actor?.roleSlug && ["admin", "editor"].includes(actor.roleSlug));
    const authorId = article.userId?._id?.toString() || article.userId?.toString();
    const isOwner = Boolean(actor?.userId && authorId === actor.userId.toString());

    if (!isPrivileged && !isOwner) {
      throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
    }
  }

  const dto = toArticleDto(article);
  if (actor?.userId) {
    const liked = await ArticleTracking.exists({
      articleId: article._id,
      eventType: "like",
      userId: actor.userId,
    });
    return { ...dto, likedByMe: Boolean(liked) };
  }

  return { ...dto, likedByMe: false };
};

export const updateArticleRecord = async (article, payload) => {
  const {
    categoryId,
    title,
    content,
    excerpt,
    tags,
    thumbnail,
    thumbnailFileId,
    status,
    isFeatured,
  } = payload;

  const previousCategoryId = article.categoryId.toString();
  const previousThumbnail = article.thumbnail;
  const previousThumbnailFileId = article.thumbnailFileId || null;
  let categoryChanged = false;

  if (categoryId !== undefined && categoryId !== previousCategoryId) {
    const category = await Category.findById(categoryId).select("_id").lean();
    if (!category) {
      throw new NotFoundError("Category not found.", "CATEGORY_NOT_FOUND");
    }
    article.categoryId = categoryId;
    categoryChanged = true;
  }

  if (title !== undefined) article.title = title;
  if (content !== undefined) article.content = content;
  if (excerpt !== undefined) article.excerpt = excerpt;
  if (tags !== undefined) article.tags = tags;
  if (thumbnail !== undefined) article.thumbnail = thumbnail;
  if (thumbnailFileId !== undefined) {
    article.thumbnailFileId = thumbnailFileId || null;
  } else if (thumbnail !== undefined && thumbnail !== previousThumbnail) {
    article.thumbnailFileId = null;
  }
  if (typeof isFeatured === "boolean") article.isFeatured = isFeatured;

  if (status !== undefined) {
    if (status === "published" && !article.publishedAt) {
      article.publishedAt = new Date();
    }
    article.status = status;
  }

  await article.save();

  if (previousThumbnailFileId && previousThumbnailFileId !== (article.thumbnailFileId || null)) {
    await deleteImageKitFileSafe(previousThumbnailFileId);
  }

  if (categoryChanged) {
    await Promise.all([
      Category.updateOne(
        { _id: previousCategoryId, totalArticle: { $gt: 0 } },
        { $inc: { totalArticle: -1 } }
      ),
      Category.findByIdAndUpdate(categoryId, { $inc: { totalArticle: 1 } }),
    ]);
  }

  const populated = await Article.findById(article._id)
    .populate("userId", "name username avatar")
    .populate("categoryId", "name slug")
    .lean();

  const dto = toArticleDto(populated);
  emitArticleEvent("articleUpdated", dto, dto.status === "published");
  return dto;
};

export const deleteArticleRecord = async (article) => {
  const articleId = article._id;

  const commentIds = (await Comment.find({ articleId }).select("_id").lean()).map((c) => c._id);

  await Promise.all([
    Article.findByIdAndDelete(articleId),
    User.updateOne(
      { _id: article.userId, totalArticle: { $gt: 0 } },
      { $inc: { totalArticle: -1 } }
    ),
    Category.updateOne(
      { _id: article.categoryId, totalArticle: { $gt: 0 } },
      { $inc: { totalArticle: -1 } }
    ),
    Comment.deleteMany({ articleId }),
    commentIds.length > 0
      ? LikeComment.deleteMany({ commentId: { $in: commentIds } })
      : Promise.resolve(),
    Save.deleteMany({ articleId }),
    ArticleTracking.deleteMany({ articleId }),
  ]);

  if (article.thumbnailFileId) {
    await deleteImageKitFileSafe(article.thumbnailFileId);
  }

  emitArticleEvent("articleDeleted", articleId.toString(), true);
};
