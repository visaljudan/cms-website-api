import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../core/errors.js";
import Article from "../models/article.model.js";
import Comment from "../models/comment.model.js";
import User from "../models/user.model.js";
import { asyncHandler } from "./asyncHandler.js";
import { requestContextStorage } from "./logger.js";
import { isValidObjectId } from "./query.js";

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token === "undefined" || token === "null") {
    return null;
  }
  return token;
};

const loadAuthenticatedUser = async (token) => {
  const env = getEnv();
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new UnauthorizedError("Unauthorized, token expired.", "TOKEN_EXPIRED");
    }
    throw new UnauthorizedError("Unauthorized, invalid token.", "INVALID_TOKEN");
  }

  const userId = decoded?.user || decoded?.sub;
  if (!userId || !isValidObjectId(String(userId))) {
    throw new UnauthorizedError("Unauthorized, invalid token payload.", "INVALID_TOKEN");
  }

  const user = await User.findById(userId)
    .populate("roleId", "name slug permissions status isSystem")
    .lean();

  if (!user) {
    throw new UnauthorizedError("Unauthorized, user not found.", "USER_NOT_FOUND");
  }

  if (user.status !== "active") {
    throw new ForbiddenError(
      `Account is ${user.status} and cannot access this resource.`,
      "ACCOUNT_NOT_ACTIVE"
    );
  }

  if (!user.roleId || typeof user.roleId !== "object") {
    throw new ForbiddenError("Unauthorized - No valid role assigned.", "ROLE_NOT_ASSIGNED");
  }

  if (user.roleId.status !== "active") {
    throw new ForbiddenError("Unauthorized - Assigned role is inactive.", "ROLE_INACTIVE");
  }

  return { user, role: user.roleId };
};

export const hasRolePermission = (role, resource, action) => {
  if (!role || role.status !== "active") return false;
  if (role.slug === "admin") return true;
  return Array.isArray(role.permissions)
    ? role.permissions.some(
        (perm) =>
          perm.resource === resource && Array.isArray(perm.actions) && perm.actions.includes(action)
      )
    : false;
};

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw new UnauthorizedError("Unauthorized, no token provided.", "NO_TOKEN");
  }

  const { user, role } = await loadAuthenticatedUser(token);
  req.user = user;
  req.role = role;
  req.isAdmin = role.slug === "admin";

  const ctx = requestContextStorage.getStore();
  if (ctx) {
    ctx.actorId = user._id.toString();
  }

  next();
});

export const softAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    req.role = null;
    req.isAdmin = false;
    return next();
  }

  try {
    const { user, role } = await loadAuthenticatedUser(token);
    req.user = user;
    req.role = role;
    req.isAdmin = role.slug === "admin";

    const ctx = requestContextStorage.getStore();
    if (ctx) {
      ctx.actorId = user._id.toString();
    }
  } catch {
    req.user = null;
    req.role = null;
    req.isAdmin = false;
  }

  return next();
});

export const requirePermission = (resource, action) =>
  asyncHandler(async (req, _res, next) => {
    if (!req.user || !req.role) {
      throw new UnauthorizedError("Unauthorized, authentication required.", "UNAUTHORIZED");
    }

    if (!hasRolePermission(req.role, resource, action)) {
      throw new ForbiddenError("Forbidden - Insufficient permissions.", "INSUFFICIENT_PERMISSIONS");
    }

    next();
  });

export const authorizeRoleAction = (resource, action) => [
  requireAuth,
  requirePermission(resource, action),
];

export const requireAdmin = asyncHandler(async (req, _res, next) => {
  if (!req.user || !req.role) {
    throw new UnauthorizedError("Unauthorized, authentication required.", "UNAUTHORIZED");
  }
  if (req.role.slug !== "admin") {
    throw new ForbiddenError("Access denied. Admin role required.", "ADMIN_REQUIRED");
  }
  next();
});

export const authorizeUpdateUser = [
  requireAuth,
  asyncHandler(async (req, _res, next) => {
    const targetUserId = req.params.id;
    if (!isValidObjectId(targetUserId)) {
      throw new BadRequestError("Invalid User ID format.", "INVALID_ID");
    }

    const isSelf = req.user._id.toString() === targetUserId;
    const isAdmin = req.role.slug === "admin";
    const canUpdateUsers = hasRolePermission(req.role, "users", "update");

    if (isAdmin || (isSelf && canUpdateUsers) || isSelf) {
      req.isAdmin = isAdmin;
      return next();
    }

    throw new ForbiddenError("Forbidden - Insufficient permissions.", "INSUFFICIENT_PERMISSIONS");
  }),
];

export const authorizeArticle = [
  requireAuth,
  asyncHandler(async (req, _res, next) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Invalid Article ID format.", "INVALID_ID");
    }

    const article = await Article.findById(id);
    if (!article) {
      throw new NotFoundError("Article not found.", "ARTICLE_NOT_FOUND");
    }

    const isAdminOrEditor = ["admin", "editor"].includes(req.role.slug);
    const isAuthorOfArticle =
      req.role.slug === "author" && article.userId.toString() === req.user._id.toString();

    if (!isAdminOrEditor && !isAuthorOfArticle) {
      throw new ForbiddenError(
        "Forbidden - You are not allowed to modify this article.",
        "FORBIDDEN_ARTICLE_ACCESS"
      );
    }

    req.targetArticle = article;
    next();
  }),
];

export const authorizeComment = [
  requireAuth,
  asyncHandler(async (req, _res, next) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Invalid Comment ID format.", "INVALID_ID");
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      throw new NotFoundError("Comment not found.", "COMMENT_NOT_FOUND");
    }

    const isAdminOrEditor = ["admin", "editor"].includes(req.role.slug);
    const isOwnerOfComment = comment.userId.toString() === req.user._id.toString();

    let isArticleAuthorDeleting = false;
    if (
      !isAdminOrEditor &&
      !isOwnerOfComment &&
      req.method === "DELETE" &&
      req.role.slug === "author"
    ) {
      const article = await Article.findById(comment.articleId).select("userId").lean();
      isArticleAuthorDeleting = Boolean(
        article && article.userId.toString() === req.user._id.toString()
      );
    }

    if (!isAdminOrEditor && !isOwnerOfComment && !isArticleAuthorDeleting) {
      throw new ForbiddenError(
        "Forbidden - You are not allowed to modify this comment.",
        "FORBIDDEN_COMMENT_ACCESS"
      );
    }

    req.targetComment = comment;
    next();
  }),
];

export const requireOwnerOrAdmin = [
  requireAuth,
  asyncHandler(async (req, _res, next) => {
    const { id } = req.params;
    const isAdmin = req.role.slug === "admin";
    const isOwner = req.user._id.toString() === id;

    if (!isAdmin && !isOwner) {
      throw new ForbiddenError(
        "Access denied. You are not authorized to access this resource.",
        "FORBIDDEN"
      );
    }

    next();
  }),
];

// Backward-compatible aliases
export const auth = requireAuth;
export const admin = requireAdmin;
export const ownerOrAdmin = requireOwnerOrAdmin;
