import express from "express";
import { auth, admin } from "../utils/verify.js";
import {
  createArticle,
  deleteArticle,
  getArticle,
  getArticles,
  updateArticle,
} from "../controllers/article.controller.js";

const articleRouter = express.Router();

articleRouter.get("/", getArticles);
articleRouter.get("/:id", getArticle);

articleRouter.post("/", auth, createArticle);
articleRouter.patch("/:id", updateArticle); 
articleRouter.delete("/:id", deleteArticle);

export default articleRouter;
