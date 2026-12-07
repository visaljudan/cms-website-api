import slugify from "slugify";
import { ConflictError, ForbiddenError, NotFoundError } from "../core/errors.js";
import { toRoleDto } from "../mappers/user.mapper.js";
import Role from "../models/role.model.js";
import User from "../models/user.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitRoleEvent } from "../utils/socketioFunctions.js";

const PROTECTED_ROLE_SLUGS = new Set(["admin", "user", "editor", "author"]);
const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "name", "slug", "status"];

export const createRole = async ({ name, description, permissions, status }) => {
  const nameRegex = new RegExp(`^${escapeRegex(name)}$`, "i");
  const slug = slugify(name, { lower: true, strict: true, trim: true });
  const slugRegex = new RegExp(`^${escapeRegex(slug)}$`, "i");

  const [existingName, existingSlug] = await Promise.all([
    Role.exists({ name: nameRegex }),
    Role.exists({ slug: slugRegex }),
  ]);

  if (existingName) {
    throw new ConflictError("Role name already exists.", "ROLE_NAME_EXISTS");
  }
  if (existingSlug) {
    throw new ConflictError("Role slug already exists.", "ROLE_SLUG_EXISTS");
  }

  const role = await Role.create({
    name,
    slug,
    description: description || "",
    permissions,
    status: status || "active",
  });

  const dto = toRoleDto(role);
  emitRoleEvent("roleCreated", dto);
  return dto;
};

export const listRoles = async (queryParams) => {
  const { page, limit, sort, order, search, status } = queryParams;
  const pagination = buildPagination({ page, limit });
  const sortSpec = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });

  const filter = {};
  if (status) {
    filter.status = status;
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: regex }, { slug: regex }, { description: regex }];
  }

  const [roles, total] = await Promise.all([
    Role.find(filter).sort(sortSpec).skip(pagination.skip).limit(pagination.limit).lean(),
    Role.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: roles.map(toRoleDto),
  };
};

export const getRoleById = async (id) => {
  const role = await Role.findById(id).lean();
  if (!role) {
    throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
  }
  return toRoleDto(role);
};

export const updateRoleById = async (id, { name, description, permissions, status }) => {
  const role = await Role.findById(id);
  if (!role) {
    throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
  }

  const isProtected = role.isSystem || PROTECTED_ROLE_SLUGS.has(role.slug);

  if (name !== undefined && name !== role.name) {
    const newSlug = slugify(name, { lower: true, strict: true, trim: true });
    if (isProtected && newSlug !== role.slug) {
      throw new ForbiddenError(
        `System role '${role.slug}' cannot change its slug.`,
        "PROTECTED_ROLE_MUTATION"
      );
    }

    const nameRegex = new RegExp(`^${escapeRegex(name)}$`, "i");
    const slugRegex = new RegExp(`^${escapeRegex(newSlug)}$`, "i");
    const [existingName, existingSlug] = await Promise.all([
      Role.exists({ name: nameRegex, _id: { $ne: id } }),
      Role.exists({ slug: slugRegex, _id: { $ne: id } }),
    ]);

    if (existingName) {
      throw new ConflictError("Role name already exists.", "ROLE_NAME_EXISTS");
    }
    if (existingSlug) {
      throw new ConflictError("Role slug already exists.", "ROLE_SLUG_EXISTS");
    }

    role.name = name;
    role.slug = newSlug;
  }

  if (description !== undefined) {
    role.description = description;
  }

  if (permissions !== undefined) {
    role.permissions = permissions;
  }

  if (status !== undefined && status !== role.status) {
    if (isProtected && status === "inactive") {
      throw new ForbiddenError(
        `System role '${role.slug}' cannot be deactivated.`,
        "PROTECTED_ROLE_DEACTIVATION"
      );
    }
    role.status = status;
  }

  await role.save();
  const dto = toRoleDto(role);
  emitRoleEvent("roleUpdated", dto);
  return dto;
};

export const deleteRoleById = async (id) => {
  const role = await Role.findById(id).lean();
  if (!role) {
    throw new NotFoundError("Role not found.", "ROLE_NOT_FOUND");
  }

  if (role.isSystem || PROTECTED_ROLE_SLUGS.has(role.slug)) {
    throw new ForbiddenError(
      `System role '${role.slug}' cannot be deleted.`,
      "PROTECTED_ROLE_DELETE"
    );
  }

  const assignedToUser = await User.exists({ roleId: id });
  if (assignedToUser) {
    throw new ConflictError(
      "Cannot delete role because it is currently assigned to one or more users.",
      "ROLE_IN_USE"
    );
  }

  await Role.findByIdAndDelete(id);
  emitRoleEvent("roleDeleted", { _id: id });
};
