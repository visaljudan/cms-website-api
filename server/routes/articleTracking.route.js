import express from "express";
import {
  trackArticleEvent,
  getArticleStats,
} from "../controllers/articleTracking.controller.js";

const articleTrackingRouter = express.Router();

articleTrackingRouter.post("/track-article", trackArticleEvent);
articleTrackingRouter.get("/articles/:articleId/stats", getArticleStats);

export default articleTrackingRouter;
