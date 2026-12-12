import slugify from "slugify";
import { BadRequestError, ConflictError, NotFoundError } from "../core/errors.js";
import { toCategoryDto } from "../mappers/editorial.mapper.js";
import Article from "../models/article.model.js";
import Category from "../models/category.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitCategoryEvent } from "../utils/socketioFunctions.js";
import { deleteImageKitFileSafe } from "./media.service.js";

const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "name", "slug", "totalArticle", "status"];

export const createCategoryRecord = async ({ name, description, image, imageFileId, status }) => {
  const escapedName = escapeRegex(name);
  const existingName = await Category.exists({
    name: { $regex: new RegExp(`^${escapedName}$`, "i") },
  });
  if (existingName) {
    throw new ConflictError("Category name already exists.", "CATEGORY_NAME_EXISTS");
  }

  const slug = slugify(name, { lower: true, strict: true, trim: true });
  if (!slug) {
    throw new BadRequestError(
      "Category name must contain alphanumeric characters.",
      "INVALID_CATEGORY_NAME"
    );
  }

  const existingSlug = await Category.exists({ slug });
  if (existingSlug) {
    throw new ConflictError("Category slug already exists.", "CATEGORY_SLUG_EXISTS");
  }

  const category = await Category.create({
    name,
    slug,
    description: description || "",
    image,
    imageFileId: imageFileId || null,
    status: status || "active",
  });

  const dto = toCategoryDto(category);
  emitCategoryEvent("categoryCreated", dto, dto.status === "active");
  return dto;
};

export const listCategories = async (
  { page, limit, sort, order, search, slug, status },
  { canViewInactive = false } = {}
) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  if (canViewInactive) {
    if (status) filter.status = status;
  } else {
    filter.status = "active";
  }

  if (slug) {
    filter.slug = slug;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: safeRegex }, { slug: safeRegex }, { description: safeRegex }];
  }

  const [categories, total] = await Promise.all([
    Category.find(filter).sort(sortObj).skip(pagination.skip).limit(pagination.limit).lean(),
    Category.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: categories.map(toCategoryDto),
  };
};

export const getCategoryById = async (id, { canViewInactive = false } = {}) => {
  const query = canViewInactive ? { _id: id } : { _id: id, status: "active" };
  const category = await Category.findOne(query).lean();
  if (!category) {
    throw new NotFoundError("Category not found.", "CATEGORY_NOT_FOUND");
  }
  return toCategoryDto(category);
};

export const updateCategoryById = async (id, { name, description, image, imageFileId, status }) => {
  const category = await Category.findById(id);
  if (!category) {
    throw new NotFoundError("Category not found.", "CATEGORY_NOT_FOUND");
  }
  const previousImage = category.image;
  const previousImageFileId = category.imageFileId || null;

  if (name !== undefined && name !== category.name) {
    const escapedName = escapeRegex(name);
    const existingName = await Category.exists({
      _id: { $ne: id },
      name: { $regex: new RegExp(`^${escapedName}$`, "i") },
    });
    if (existingName) {
      throw new ConflictError("Category name already exists.", "CATEGORY_NAME_EXISTS");
    }

    const newSlug = slugify(name, { lower: true, strict: true, trim: true });
    if (!newSlug) {
      throw new BadRequestError(
        "Category name must contain alphanumeric characters.",
        "INVALID_CATEGORY_NAME"
      );
    }

    const existingSlug = await Category.exists({ _id: { $ne: id }, slug: newSlug });
    if (existingSlug) {
      throw new ConflictError("Category slug already exists.", "CATEGORY_SLUG_EXISTS");
    }

    category.name = name;
    category.slug = newSlug;
  }

  if (description !== undefined) category.description = description;
  if (image !== undefined) category.image = image;
  if (imageFileId !== undefined) {
    category.imageFileId = imageFileId || null;
  } else if (image !== undefined && image !== previousImage) {
    category.imageFileId = null;
  }
  if (status !== undefined) category.status = status;

  await category.save();

  if (previousImageFileId && previousImageFileId !== (category.imageFileId || null)) {
    await deleteImageKitFileSafe(previousImageFileId);
  }
  const dto = toCategoryDto(category);
  emitCategoryEvent("categoryUpdated", dto, dto.status === "active");
  return dto;
};

export const deleteCategoryById = async (id) => {
  const category = await Category.findById(id).lean();
  if (!category) {
    throw new NotFoundError("Category not found.", "CATEGORY_NOT_FOUND");
  }

  const hasArticles = await Article.exists({ categoryId: id });
  if (hasArticles) {
    throw new ConflictError(
      "Cannot delete category because articles are still assigned to it.",
      "CATEGORY_IN_USE"
    );
  }

  await Category.findByIdAndDelete(id);
  if (category.imageFileId) {
    await deleteImageKitFileSafe(category.imageFileId);
  }
  emitCategoryEvent("categoryDeleted", id, true);
};
