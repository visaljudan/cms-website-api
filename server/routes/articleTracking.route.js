import express from "express";
import { getArticleStats, trackArticleEvent } from "../controllers/articleTracking.controller.js";
import { trackingLimiter } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import { articleStatsParamSchema, trackArticleEventSchema } from "../schemas/article.schema.js";
import { authorizeRoleAction, softAuth } from "../utils/verify.js";

const articleTrackingRouter = express.Router();

// Canonical + legacy tracking endpoints
articleTrackingRouter.post(
  "/track",
  trackingLimiter,
  softAuth,
  validateRequest(trackArticleEventSchema),
  trackArticleEvent
);
articleTrackingRouter.post(
  "/track-article",
  trackingLimiter,
  softAuth,
  validateRequest(trackArticleEventSchema),
  trackArticleEvent
);

// Canonical stats endpoint (mounted before /:id in app.js) + protected by RBAC
articleTrackingRouter.get(
  "/:articleId/stats",
  ...authorizeRoleAction("articles", "read"),
  validateRequest(articleStatsParamSchema),
  getArticleStats
);

export default articleTrackingRouter;
