import bcrypt from "bcryptjs";
import { ConflictError, ForbiddenError, NotFoundError } from "../core/errors.js";
import { toPublicUserDto, toUserDto } from "../mappers/user.mapper.js";
import Article from "../models/article.model.js";
import LikeComment from "../models/likeComment.model.js";
import RefreshToken from "../models/refreshToken.model.js";
import Role from "../models/role.model.js";
import Save from "../models/save.model.js";
import User from "../models/user.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitUserEvent } from "../utils/socketioFunctions.js";
import { deleteImageKitFileSafe } from "./media.service.js";

const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "name",
  "username",
  "totalArticle",
  "status",
];

const DEFAULT_AVATAR =
  "https://static.vecteezy.com/system/resources/previews/037/135/884/non_2x/active-user-verified-user-modern-icon-illustration-free-png.png";

export const createUserRecord = async ({
  name,
  username,
  email,
  password,
  avatar,
  avatarFileId,
  cover,
  bio,
  roleId,
  status,
}) => {
  const [existingUsername, existingEmail] = await Promise.all([
    User.exists({ username }),
    User.exists({ email }),
  ]);

  if (existingUsername) {
    throw new ConflictError("Username already exists.", "USERNAME_EXISTS");
  }
  if (existingEmail) {
    throw new ConflictError("Email already exists.", "EMAIL_EXISTS");
  }

  let resolvedRoleId = roleId;
  if (resolvedRoleId) {
    const roleExists = await Role.exists({ _id: resolvedRoleId });
    if (!roleExists) {
      throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
    }
  } else {
    const defaultRole = await Role.findOne({ slug: "user" }).select("_id").lean();
    if (!defaultRole) {
      throw new NotFoundError("Default user role not found.", "DEFAULT_ROLE_NOT_FOUND");
    }
    resolvedRoleId = defaultRole._id;
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const created = await User.create({
    name,
    username,
    email,
    password: hashedPassword,
    avatar: avatar || DEFAULT_AVATAR,
    avatarFileId: avatarFileId || null,
    cover: cover || "",
    bio: bio || "",
    roleId: resolvedRoleId,
    status: status || "active",
  });

  const populated = await User.findById(created._id)
    .populate("roleId", "name slug permissions status")
    .lean();

  const userDto = toUserDto(populated);
  emitUserEvent("userCreated", userDto);
  return userDto;
};

export const listUsers = async (queryParams, { canReadFull }) => {
  const {
    page,
    limit,
    sort,
    order,
    search,
    roleId,
    roleSlug,
    roleStatus,
    status,
    noUserId,
    admin,
  } = queryParams;

  const pagination = buildPagination({ page, limit });
  const sortSpec = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });

  const filter = {};
  if (noUserId) {
    filter._id = { $ne: noUserId };
  }

  // Public viewers only see active users and cannot search by private email
  if (!canReadFull) {
    filter.status = "active";
  } else if (status) {
    filter.status = status;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = canReadFull
      ? [{ name: regex }, { username: regex }, { email: regex }]
      : [{ name: regex }, { username: regex }];
  }

  // Resolve all role-based filters cleanly without overwriting each other
  const roleIdSets = [];

  if (roleId) {
    const role = await Role.findById(roleId).select("_id").lean();
    if (!role) {
      throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
    }
    roleIdSets.push([role._id.toString()]);
  }

  if (roleSlug) {
    const role = await Role.findOne({ slug: roleSlug }).select("_id").lean();
    if (!role) {
      throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
    }
    roleIdSets.push([role._id.toString()]);
  }

  if (canReadFull && roleStatus) {
    const matchingRoles = await Role.find({ status: roleStatus }).select("_id").lean();
    roleIdSets.push(matchingRoles.map((r) => r._id.toString()));
  }

  if (canReadFull && admin !== undefined) {
    const adminRoles = await Role.find({ slug: "admin" }).select("_id").lean();
    const adminIds = adminRoles.map((r) => r._id.toString());
    if (admin === "true") {
      roleIdSets.push(adminIds);
    } else {
      const nonAdminRoles = await Role.find({ slug: { $ne: "admin" } })
        .select("_id")
        .lean();
      roleIdSets.push(nonAdminRoles.map((r) => r._id.toString()));
    }
  }

  if (roleIdSets.length > 0) {
    const intersection = roleIdSets.reduce((acc, current) =>
      acc.filter((id) => current.includes(id))
    );
    filter.roleId = { $in: intersection };
  }

  const populateFields = canReadFull ? "name slug permissions status" : "name slug";

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate("roleId", populateFields)
      .sort(sortSpec)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const mapper = canReadFull ? toUserDto : toPublicUserDto;

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: users.map(mapper),
  };
};

export const getUserById = async (id, { canReadFull, actorId }) => {
  const isSelf = actorId && actorId.toString() === id;
  const fullAccess = canReadFull || isSelf;
  const populateFields = fullAccess ? "name slug permissions status" : "name slug";

  const user = await User.findById(id).populate("roleId", populateFields).lean();
  if (!user || (!fullAccess && user.status !== "active")) {
    throw new NotFoundError("User not found.", "USER_NOT_FOUND");
  }

  return fullAccess ? toUserDto(user) : toPublicUserDto(user);
};

export const updateUserById = async (id, payload, { actorId, isAdmin }) => {
  const user = await User.findById(id);
  if (!user) {
    throw new NotFoundError("User not found.", "USER_NOT_FOUND");
  }

  // Strictly block privilege escalation by non-admin callers
  if (!isAdmin && (payload.roleId !== undefined || payload.status !== undefined)) {
    throw new ForbiddenError(
      "Forbidden - Only administrators can modify roleId or account status.",
      "PRIVILEGE_ESCALATION_DENIED"
    );
  }

  const isSelf = actorId && actorId.toString() === id;

  if (payload.name !== undefined) {
    user.name = payload.name;
  }

  if (payload.username !== undefined && payload.username !== user.username) {
    const exists = await User.exists({ username: payload.username, _id: { $ne: id } });
    if (exists) {
      throw new ConflictError("Username already exists.", "USERNAME_EXISTS");
    }
    user.username = payload.username;
  }

  if (payload.email !== undefined && payload.email !== user.email) {
    const exists = await User.exists({ email: payload.email, _id: { $ne: id } });
    if (exists) {
      throw new ConflictError("Email already exists.", "EMAIL_EXISTS");
    }
    user.email = payload.email;
  }

  const previousAvatar = user.avatar;
  const previousAvatarFileId = user.avatarFileId || null;

  if (payload.avatar !== undefined) user.avatar = payload.avatar;
  if (payload.avatarFileId !== undefined) {
    user.avatarFileId = payload.avatarFileId || null;
  } else if (payload.avatar !== undefined && payload.avatar !== previousAvatar) {
    user.avatarFileId = null;
  }
  if (payload.cover !== undefined) user.cover = payload.cover;
  if (payload.bio !== undefined) user.bio = payload.bio;

  let shouldRevokeSessions = false;

  if (payload.password !== undefined) {
    user.password = await bcrypt.hash(payload.password, 10);
    shouldRevokeSessions = true;
  }

  if (isAdmin && payload.roleId !== undefined && payload.roleId !== user.roleId.toString()) {
    const newRole = await Role.findById(payload.roleId).lean();
    if (!newRole) {
      throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
    }
    if (isSelf && newRole.slug !== "admin") {
      throw new ForbiddenError("Administrators cannot demote themselves.", "SELF_DEMOTION_DENIED");
    }
    user.roleId = newRole._id;
  }

  if (isAdmin && payload.status !== undefined && payload.status !== user.status) {
    if (isSelf && payload.status !== "active") {
      throw new ForbiddenError(
        "Administrators cannot deactivate or suspend their own account.",
        "SELF_DEACTIVATION_DENIED"
      );
    }
    user.status = payload.status;
    if (payload.status !== "active") {
      shouldRevokeSessions = true;
    }
  }

  await user.save();

  if (previousAvatarFileId && previousAvatarFileId !== (user.avatarFileId || null)) {
    await deleteImageKitFileSafe(previousAvatarFileId);
  }

  if (shouldRevokeSessions) {
    await RefreshToken.updateMany(
      { userId: user._id, isRevoked: false },
      { $set: { isRevoked: true } }
    );
  }

  const populatedUser = await User.findById(user._id)
    .populate("roleId", "name slug permissions status")
    .lean();

  const userDto = toUserDto(populatedUser);
  emitUserEvent("userUpdated", userDto, user._id.toString());

  return { user: userDto };
};

export const deleteUserById = async (id, { actorId }) => {
  if (actorId && actorId.toString() === id) {
    throw new ForbiddenError("You cannot delete your own account.", "SELF_DELETE_DENIED");
  }

  const user = await User.findById(id).lean();
  if (!user) {
    throw new NotFoundError("User not found.", "USER_NOT_FOUND");
  }

  const hasArticles = await Article.exists({ userId: id });
  if (hasArticles) {
    throw new ConflictError(
      "Cannot delete user with existing articles. Reassign or delete their articles first, or set status to 'deleted'.",
      "USER_HAS_ARTICLES"
    );
  }

  await Promise.all([
    RefreshToken.deleteMany({ userId: id }),
    Save.deleteMany({ userId: id }),
    LikeComment.deleteMany({ userId: id }),
    User.findByIdAndDelete(id),
  ]);

  if (user.avatarFileId) {
    await deleteImageKitFileSafe(user.avatarFileId);
  }

  emitUserEvent("userDeleted", { _id: id }, id);
};
