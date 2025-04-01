import jwt from "jsonwebtoken";
import { sendError } from "./response.js";
import User from "../models/user.model.js";
import Role from "../models/role.model.js";
import Article from "../models/article.model.js";
import Comment from "../models/comment.model.js";

export const auth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return sendError(res, 401, "Unauthorized, no token provided");
  }

  const token = authHeader.trim().split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findOne({
      _id: decoded.user,
    });

    if (!user) {
      return sendError(res, 404, "User not found!");
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return sendError(res, 401, "Unauthorized, token expired");
    }

    return sendError(res, 401, "Unauthorized, invalid token", error.message);
  }
};

//General Permissions
export const authorizeRoleAction =
  (resource, action) => async (req, res, next) => {
    await auth(req, res, async () => {
      const userId = req.user?._id;

      // Fetch user with role
      const user = await User.findById(userId).populate("roleId");
      if (!user || !user.roleId) {
        return sendError(res, 403, "Unauthorized - No role assigned");
      }

      const role = await Role.findById(user.roleId);
      if (!role) {
        return sendError(res, 403, "Unauthorized - Invalid role");
      }

      // Check if user has permission to perform the action on the resource
      const hasPermission = role.permissions.some(
        (perm) => perm.resource === resource && perm.actions.includes(action)
      );

      if (!hasPermission) {
        return sendError(res, 403, "Forbidden - Insufficient permissions");
      }

      next();
    });
  };

//Permissions for users schema
export const authorizeUpdateUser = async (req, res, next) => {
  await auth(req, res, async () => {
    const userId = req.user?._id;
    const targetUserId = req.params.id;

    const user = await User.findById(userId).populate("roleId");
    if (!user || !user.roleId) {
      return sendError(res, 403, "Unauthorized - No role assigned");
    }

    const role = await Role.findById(user.roleId);
    if (!role) {
      return sendError(res, 403, "Unauthorized - Invalid role");
    }

    // Check permission
    const canUpdate = role.permissions.some(
      (perm) => perm.resource === "users" && perm.actions.includes("update")
    );

    // Allow admins to update any user, but normal users only their own profile
    if (
      !canUpdate ||
      (user.roleId.slug !== "admin" && userId.toString() !== targetUserId)
    ) {
      return sendError(res, 403, "Forbidden - Insufficient permissions");
    }

    next();
  });
};

// Permission for article
export const authorizeArticle = async (req, res, next) => {
  await auth(req, res, async () => {
    try {
      const userId = req.user?._id; // Authenticated user ID
      const userRole = req.user?.roleId; // User's role ID
      console.log(userRole);

      // Fetch the article being updated
      const { id } = req.params;
      const article = await Article.findById(id);

      if (!article) {
        return sendError(res, 404, "Article not found.");
      }

      // Fetch user role and permissions
      const role = await Role.findById(userRole);
      if (!role) {
        return sendError(res, 403, "Unauthorized - Role not found.");
      }

      // Admin and Editor can update any article
      const isAdminOrEditor = ["admin", "editor"].includes(role.slug);

      // Author can only update their own articles
      const isAuthorOfArticle =
        role.slug === "author" &&
        article.userId.toString() === userId.toString();

      if (isAdminOrEditor || isAuthorOfArticle) {
        return next(); // Grant permission
      }

      return sendError(
        res,
        403,
        "Forbidden - You are not allowed to update this article."
      );
    } catch (error) {
      next(error);
    }
  });
};

// Permission for comment
export const authorizeComment = async (req, res, next) => {
  await auth(req, res, async () => {
    try {
      const userId = req.user?._id; // Authenticated user ID
      const userRole = req.user?.roleId; // User's role ID

      // Fetch the comment being updated
      const { id } = req.params;
      const comment = await Comment.findById(id);

      if (!comment) {
        return sendError(res, 404, "Comment not found.");
      }

      // Fetch user role and permissions
      const role = await Role.findById(userRole);
      if (!role) {
        return sendError(res, 403, "Unauthorized - Role not found.");
      }

      // Admin and Editor can update or delete any comment
      const isAdminOrEditor = ["admin", "editor"].includes(role.slug);

      const isOwnerOfComment = comment.userId.toString() === userId.toString();

      if (isAdminOrEditor || isOwnerOfComment) {
        return next();
      }

      return sendError(
        res,
        403,
        "Forbidden - You are not allowed to modify this comment."
      );
    } catch (error) {
      next(error);
    }
  });
};

export const admin = async (req, res, next) => {
  const user = req.user;
  const role = await Role.findById(user.roleId);

  if (!role) {
    return sendError(res, 404, "Role not found");
  }
  if (role.slug !== "admin") {
    return sendError(res, 403, "Access denied. Admin role required.");
  }
  next();
};

export const ownerOrAdmin = async (req, res, next) => {
  const user = req.user;
  const { id } = req.params;
  const role = await Role.findById(user.roleId);

  if (!role) {
    return sendError(res, 404, "Role not found.");
  }

  if (role.slug === "admin" || user._id === id) {
    return sendError(
      res,
      403,
      "Access denied. You are not authorized to access this resource."
    );
  }
};
