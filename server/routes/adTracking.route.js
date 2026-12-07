import express from "express";
import { getAdStats, trackAdEvent } from "../controllers/adTracking.controller.js";
import { trackingLimiter } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import { adIdParamSchema, trackAdEventSchema } from "../schemas/advertising.schema.js";
import { authorizeRoleAction, softAuth } from "../utils/verify.js";

const adTrackingRouter = express.Router();

// Canonical + legacy tracking endpoints
adTrackingRouter.post(
  "/track",
  trackingLimiter,
  softAuth,
  validateRequest(trackAdEventSchema),
  trackAdEvent
);
adTrackingRouter.post(
  "/track-ad",
  trackingLimiter,
  softAuth,
  validateRequest(trackAdEventSchema),
  trackAdEvent
);

// Canonical stats endpoint (mounted before /:id in app.js) + protected by RBAC
adTrackingRouter.get(
  "/:id/stats",
  ...authorizeRoleAction("ads", "read"),
  validateRequest(adIdParamSchema),
  getAdStats
);

export default adTrackingRouter;
