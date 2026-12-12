import express from "express";
import {
  analyticsDevices,
  analyticsEngagement,
  analyticsOverview,
  analyticsPages,
  analyticsSources,
  analyticsTrends,
  collectAnalytics,
} from "../controllers/analytics.controller.js";
import { BadRequestError } from "../core/errors.js";
import { analyticsLimiter } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import { analyticsQuerySchema, collectAnalyticsSchema } from "../schemas/analytics.schema.js";
import { authorizeRoleAction } from "../utils/verify.js";

const analyticsRouter = express.Router();

// Support navigator.sendBeacon payloads sent as text/plain JSON without CORS preflight
const parseBeaconTextBody = (req, _res, next) => {
  if (typeof req.body === "string" && req.body.trim().length > 0) {
    try {
      req.body = JSON.parse(req.body);
    } catch {
      return next(new BadRequestError("Invalid JSON payload in analytics beacon.", "INVALID_JSON"));
    }
  }
  return next();
};

analyticsRouter.post(
  "/collect",
  analyticsLimiter,
  express.text({ type: "text/plain", limit: "64kb" }),
  parseBeaconTextBody,
  validateRequest(collectAnalyticsSchema),
  collectAnalytics
);

analyticsRouter.get(
  "/overview",
  ...authorizeRoleAction("analytics", "read"),
  validateRequest(analyticsQuerySchema),
  analyticsOverview
);

analyticsRouter.get(
  "/trends",
  ...authorizeRoleAction("analytics", "read"),
  validateRequest(analyticsQuerySchema),
  analyticsTrends
);

analyticsRouter.get(
  "/pages",
  ...authorizeRoleAction("analytics", "read"),
  validateRequest(analyticsQuerySchema),
  analyticsPages
);

analyticsRouter.get(
  "/sources",
  ...authorizeRoleAction("analytics", "read"),
  validateRequest(analyticsQuerySchema),
  analyticsSources
);

analyticsRouter.get(
  "/devices",
  ...authorizeRoleAction("analytics", "read"),
  validateRequest(analyticsQuerySchema),
  analyticsDevices
);

analyticsRouter.get(
  "/engagement",
  ...authorizeRoleAction("analytics", "read"),
  validateRequest(analyticsQuerySchema),
  analyticsEngagement
);

export default analyticsRouter;
