import {
  createCategoryRecord,
  deleteCategoryById,
  getCategoryById,
  listCategories,
  updateCategoryById,
} from "../services/category.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";
import { hasRolePermission } from "../utils/verify.js";

export const createCategory = asyncHandler(async (req, res) => {
  const category = await createCategoryRecord(req.body);
  return sendSuccess(res, 201, "Category created successfully", category);
});

export const getCategories = asyncHandler(async (req, res) => {
  const canViewInactive = Boolean(
    req.role && (req.role.slug === "admin" || hasRolePermission(req.role, "categories", "update"))
  );
  const result = await listCategories(req.query, { canViewInactive });
  return sendSuccess(res, 200, "Categories fetched successfully", result);
});

export const getCategory = asyncHandler(async (req, res) => {
  const canViewInactive = Boolean(
    req.role && (req.role.slug === "admin" || hasRolePermission(req.role, "categories", "update"))
  );
  const category = await getCategoryById(req.params.id, { canViewInactive });
  return sendSuccess(res, 200, "Category fetched successfully.", category);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await updateCategoryById(req.params.id, req.body);
  return sendSuccess(res, 200, "Category updated successfully.", category);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  await deleteCategoryById(req.params.id);
  return sendSuccess(res, 200, "Category deleted successfully.");
});
