import express from "express";
import {
  saveArticle,
  unsaveArticle,
  getSavedArticles,
} from "../controllers/save.controller.js";
import { auth } from "../utils/verify.js";

const saveRouter = express.Router();

saveRouter.post("/", auth, saveArticle);
saveRouter.delete("/", auth, unsaveArticle);
saveRouter.get("/", auth, getSavedArticles);

export default saveRouter;
