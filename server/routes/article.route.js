import express from "express";
import {
  createArticle,
  deleteArticle,
  getArticle,
  getArticles,
  updateArticle,
} from "../controllers/article.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  articleIdParamSchema,
  articleLookupParamSchema,
  createArticleSchema,
  getArticlesSchema,
  updateArticleSchema,
} from "../schemas/article.schema.js";
import { authorizeArticle, authorizeRoleAction, softAuth } from "../utils/verify.js";

const articleRouter = express.Router();

articleRouter.post(
  "/",
  ...authorizeRoleAction("articles", "create"),
  validateRequest(createArticleSchema),
  createArticle
);
articleRouter.get("/", softAuth, validateRequest(getArticlesSchema), getArticles);
articleRouter.get("/:id", softAuth, validateRequest(articleLookupParamSchema), getArticle);
articleRouter.patch(
  "/:id",
  ...authorizeArticle,
  validateRequest(updateArticleSchema),
  updateArticle
);
articleRouter.delete(
  "/:id",
  ...authorizeArticle,
  validateRequest(articleIdParamSchema),
  deleteArticle
);

export default articleRouter;
