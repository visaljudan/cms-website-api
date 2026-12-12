import {
  collectAnalyticsEvents,
  getAnalyticsDevices,
  getAnalyticsEngagement,
  getAnalyticsOverview,
  getAnalyticsPages,
  getAnalyticsSources,
  getAnalyticsTrends,
} from "../services/analytics.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

const extractOriginHost = (req) => {
  const origin = req.headers.origin;
  if (origin) {
    try {
      return new URL(origin).hostname;
    } catch {
      // ignore invalid origin
    }
  }
  return req.hostname || "";
};

export const collectAnalytics = asyncHandler(async (req, res) => {
  const result = await collectAnalyticsEvents(req.body, {
    ipAddress: req.ip || "unknown",
    userAgent: req.headers["user-agent"] || "",
    originHost: extractOriginHost(req),
  });

  return sendSuccess(
    res,
    result.accepted > 0 ? 201 : 200,
    result.accepted > 0 ? "Analytics events collected" : "Analytics events processed",
    result
  );
});

export const analyticsOverview = asyncHandler(async (req, res) => {
  const data = await getAnalyticsOverview(req.query);
  return sendSuccess(res, 200, "Analytics overview fetched successfully", data);
});

export const analyticsTrends = asyncHandler(async (req, res) => {
  const data = await getAnalyticsTrends(req.query);
  return sendSuccess(res, 200, "Analytics trends fetched successfully", data);
});

export const analyticsPages = asyncHandler(async (req, res) => {
  const data = await getAnalyticsPages(req.query);
  return sendSuccess(res, 200, "Page analytics fetched successfully", data);
});

export const analyticsSources = asyncHandler(async (req, res) => {
  const data = await getAnalyticsSources(req.query);
  return sendSuccess(res, 200, "Traffic sources fetched successfully", data);
});

export const analyticsDevices = asyncHandler(async (req, res) => {
  const data = await getAnalyticsDevices(req.query);
  return sendSuccess(res, 200, "Device analytics fetched successfully", data);
});

export const analyticsEngagement = asyncHandler(async (req, res) => {
  const data = await getAnalyticsEngagement(req.query);
  return sendSuccess(res, 200, "Engagement analytics fetched successfully", data);
});
