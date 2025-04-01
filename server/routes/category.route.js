import express from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategory,
  updateCategory,
} from "../controllers/category.controller.js";
import { authorizeRoleAction } from "../utils/verify.js";

const categoryRouter = express.Router();

categoryRouter.post(
  "/",
  authorizeRoleAction("categories ", "create"),
  createCategory
);
categoryRouter.get("/", getCategories);
categoryRouter.get("/:id", getCategory);
categoryRouter.patch(
  "/:id",
  authorizeRoleAction("categories", "update"),
  updateCategory
);
categoryRouter.delete(
  "/:id",
  authorizeRoleAction("categories", "delete"),
  deleteCategory
);

export default categoryRouter;
