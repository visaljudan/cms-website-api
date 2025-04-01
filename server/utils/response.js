export const sendError = (res, statusCode, message, error = null) => {
  const errorResponse = {
    success: false,
    statusCode: statusCode,
    message: message,
    error: error,
  };
  return res.status(statusCode).json(errorResponse);
};

export const sendSuccess = (res, statusCode, message, data = null) => {
  const successResponse = {
    success: true,
    statusCode: statusCode,
    message: message,
    data: data,
  };
  return res.status(statusCode).json(successResponse);
};

// User
export const formatUser = (userDoc) => {
  if (!userDoc) return null;

  const { _id, name, username, email, avatar, roleId, status, createdAt } =
    userDoc;
  return { _id, name, username, email, avatar, roleId, status, createdAt };
};

// Category
export const formatCategory = (categoryDoc) => {
  if (!categoryDoc) return null;

  const { _id, name, slug, description, image, status, createdAt } =
    categoryDoc;
  return { _id, name, slug, description, image, status, createdAt };
};

// Article
export const formatArticle = (articleDoc) => {
  if (!articleDoc) return null;

  const {
    _id,
    articleId,
    userId,
    categoryId,
    title,
    content,
    excerpt,
    tags,
    thumbnail,
    views,
    likes,
    status,
    isFeatured,
    publishedAt,
    createdAt,
  } = articleDoc;
  return {
    _id,
    articleId,
    userId,
    categoryId,
    title,
    content,
    excerpt,
    tags,
    thumbnail,
    views,
    likes,
    status,
    isFeatured,
    publishedAt,
    createdAt,
  };
};

// Comment
export const formatComment = (commentDoc) => {
  if (!commentDoc) return null;

  const {
    _id,
    articleId,
    userId,
    content,
    parentId,
    likes,
    status,
    createdAt,
  } = commentDoc;
  return {
    _id,
    articleId,
    userId,
    content,
    parentId,
    likes,
    status,
    createdAt,
  };
};

// Save
export const formatSave = (saveDoc) => {
  if (!saveDoc) return null;

  const { _id, articleId, userId, createdAt } = saveDoc;
  return {
    _id,
    articleId,
    userId,
    createdAt,
  };
};

// Advertiser
export const formatAdvertiser = (advertiserDoc) => {
  if (!advertiserDoc) return null;

  const { _id, name, email, company, website, phone } = advertiserDoc;
  return {
    _id,
    name,
    email,
    company,
    website,
    phone,
  };
};

// Ad
export const formatAd = (adDoc) => {
  if (!adDoc) return null;

  const {
    _id,
    advertiserId,
    adPlacementId,
    title,
    description,
    image,
    targetUrl,
    type,
    placement,
    status,
    startDate,
    endDate,
    budget,
    clicks,
    impressions,
    createdAt,
  } = adDoc;
  return {
    _id,
    advertiserId,
    adPlacementId,
    title,
    description,
    image,
    targetUrl,
    type,
    placement,
    status,
    startDate,
    endDate,
    budget,
    clicks,
    impressions,
    createdAt,
  };
};

// Ad placement
export const formatAdPlacement = (adPlacementDoc) => {
  if (!adPlacementDoc) return null;

  const { _id, name, location, type, dimensions, createdAt } = adPlacementDoc;
  return {
    _id,
    name,
    location,
    dimensions,
    type,
    createdAt,
  };
};

// Like
export const formatLikeComment = (likeDoc) => {
  if (!likeDoc) return null;

  const { _id, commentId, userId, createdAt } = likeDoc;
  return {
    _id,
    commentId,
    userId,
    createdAt,
  };
};

// Contact
export const formatContact = (contactDoc) => {
  if (!contactDoc) return null;

  const { _id, name, email, subject, message, createdAt } = contactDoc;
  return {
    _id,
    name,
    email,
    subject,
    message,
    createdAt,
  };
};
