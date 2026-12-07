import express from "express";
import { getSavedArticles, saveArticle, unsaveArticle } from "../controllers/save.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  getSavedArticlesSchema,
  saveArticleBodySchema,
  unsaveArticleParamSchema,
} from "../schemas/engagement.schema.js";
import { requireAuth } from "../utils/verify.js";

const saveRouter = express.Router();

saveRouter.post("/", requireAuth, validateRequest(saveArticleBodySchema), saveArticle);
// Canonical RESTful DELETE /:articleId + backward-compatible DELETE / with body
saveRouter.delete(
  "/:articleId",
  requireAuth,
  validateRequest(unsaveArticleParamSchema),
  unsaveArticle
);
saveRouter.delete("/", requireAuth, validateRequest(saveArticleBodySchema), unsaveArticle);
saveRouter.get("/", requireAuth, validateRequest(getSavedArticlesSchema), getSavedArticles);

export default saveRouter;
