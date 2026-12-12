export const toCategoryDto = (categoryDoc) => {
  if (!categoryDoc) return null;
  const doc = categoryDoc._doc ? categoryDoc._doc : categoryDoc;
  return {
    _id: doc._id,
    name: doc.name,
    slug: doc.slug,
    description: doc.description || "",
    image: doc.image,
    imageFileId: doc.imageFileId || null,
    totalArticle: doc.totalArticle ?? 0,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toArticleDto = (articleDoc) => {
  if (!articleDoc) return null;
  const doc = articleDoc._doc ? articleDoc._doc : articleDoc;
  return {
    _id: doc._id,
    articleId: doc.articleId,
    userId: doc.userId,
    categoryId: doc.categoryId,
    title: doc.title,
    content: doc.content,
    excerpt: doc.excerpt,
    tags: doc.tags || [],
    thumbnail: doc.thumbnail,
    thumbnailFileId: doc.thumbnailFileId || null,
    views: doc.views ?? 0,
    likes: doc.likes ?? 0,
    shares: doc.shares ?? 0,
    status: doc.status,
    isFeatured: Boolean(doc.isFeatured),
    publishedAt: doc.publishedAt || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toCommentDto = (commentDoc) => {
  if (!commentDoc) return null;
  const doc = commentDoc._doc ? commentDoc._doc : commentDoc;
  return {
    _id: doc._id,
    articleId: doc.articleId,
    userId: doc.userId,
    content: doc.content,
    parentId: doc.parentId || null,
    likes: doc.likes ?? 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toLikeCommentDto = (likeDoc) => {
  if (!likeDoc) return null;
  const doc = likeDoc._doc ? likeDoc._doc : likeDoc;
  return {
    _id: doc._id,
    commentId: doc.commentId,
    userId: doc.userId,
    createdAt: doc.createdAt,
  };
};

export const toSaveDto = (saveDoc) => {
  if (!saveDoc) return null;
  const doc = saveDoc._doc ? saveDoc._doc : saveDoc;
  return {
    _id: doc._id,
    articleId: doc.articleId,
    userId: doc.userId,
    createdAt: doc.createdAt,
  };
};
