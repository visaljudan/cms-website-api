import express from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategory,
  updateCategory,
} from "../controllers/category.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  categoryIdParamSchema,
  createCategorySchema,
  getCategoriesSchema,
  updateCategorySchema,
} from "../schemas/category.schema.js";
import { authorizeRoleAction, softAuth } from "../utils/verify.js";

const categoryRouter = express.Router();

// Fixed trailing-space typo ("categories " -> "categories")
categoryRouter.post(
  "/",
  ...authorizeRoleAction("categories", "create"),
  validateRequest(createCategorySchema),
  createCategory
);
categoryRouter.get("/", softAuth, validateRequest(getCategoriesSchema), getCategories);
categoryRouter.get("/:id", softAuth, validateRequest(categoryIdParamSchema), getCategory);
categoryRouter.patch(
  "/:id",
  ...authorizeRoleAction("categories", "update"),
  validateRequest(updateCategorySchema),
  updateCategory
);
categoryRouter.delete(
  "/:id",
  ...authorizeRoleAction("categories", "delete"),
  validateRequest(categoryIdParamSchema),
  deleteCategory
);

export default categoryRouter;
