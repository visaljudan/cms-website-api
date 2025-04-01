import express from "express";
import { authorizeRoleAction, authorizeArticle } from "../utils/verify.js";
import {
  createArticle,
  deleteArticle,
  getArticle,
  getArticles,
  updateArticle,
} from "../controllers/article.controller.js";

const articleRouter = express.Router();

articleRouter.post(
  "/",
  authorizeRoleAction("articles", "create"),
  createArticle
);
articleRouter.get("/", getArticles);
articleRouter.get("/:id", getArticle);
articleRouter.patch("/:id", authorizeArticle, updateArticle);
articleRouter.delete("/:id", authorizeArticle, deleteArticle);

export default articleRouter;
