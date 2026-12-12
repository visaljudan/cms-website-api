import mongoose from "mongoose";
import { BadRequestError, NotFoundError } from "../core/errors.js";
import Ad from "../models/ad.model.js";
import AdTracking from "../models/adTracking.model.js";
import { hashIpAddress, isBotUserAgent } from "../utils/analytics.util.js";

const AD_DEDUP_WINDOW_MS = {
  impression: 5 * 60 * 1000, // 5 minutes
  click: 60 * 1000, // 60 seconds
};

export const recordAdEvent = async (
  { adId, eventType, sessionId = null },
  { userId = null, ipAddress = "unknown", userAgent = "unknown" } = {}
) => {
  if (isBotUserAgent(userAgent)) {
    return { tracked: false, deduplicated: false, filtered: true };
  }

  const ad = await Ad.findById(adId).select("_id status startDate endDate").lean();
  if (!ad) {
    throw new NotFoundError("Ad not found.", "AD_NOT_FOUND");
  }

  const now = new Date();
  if (ad.status !== "active" || ad.startDate > now || ad.endDate < now) {
    throw new BadRequestError(
      "Cannot track events for an inactive or expired ad.",
      "AD_NOT_ACTIVE"
    );
  }

  const ipHash = hashIpAddress(ipAddress);
  const windowMs = AD_DEDUP_WINDOW_MS[eventType] || 60 * 1000;
  const cutoff = new Date(Date.now() - windowMs);

  const duplicateQuery = sessionId
    ? { adId, eventType, sessionId, createdAt: { $gte: cutoff } }
    : { adId, eventType, ipHash, createdAt: { $gte: cutoff } };

  const duplicate = await AdTracking.exists(duplicateQuery);

  if (duplicate) {
    return { tracked: false, deduplicated: true };
  }

  await AdTracking.create({
    adId,
    userId,
    sessionId: sessionId || null,
    eventType,
    ipHash,
    userAgent: String(userAgent || "unknown").slice(0, 250),
  });

  const counterField = eventType === "click" ? "clicks" : "impressions";
  await Ad.findByIdAndUpdate(adId, { $inc: { [counterField]: 1 } });

  return { tracked: true, deduplicated: false };
};

export const fetchAdStats = async (adId) => {
  const ad = await Ad.findById(adId).select("_id clicks impressions").lean();
  if (!ad) {
    throw new NotFoundError("Ad not found.", "AD_NOT_FOUND");
  }

  const grouped = await AdTracking.aggregate([
    { $match: { adId: new mongoose.Types.ObjectId(adId) } },
    { $group: { _id: "$eventType", count: { $sum: 1 } } },
  ]);

  let impressions = 0;
  let clicks = 0;
  for (const row of grouped) {
    if (row._id === "impression") impressions = row.count;
    if (row._id === "click") clicks = row.count;
  }

  const totalImpressions = Math.max(impressions, ad.impressions ?? 0);
  const totalClicks = Math.max(clicks, ad.clicks ?? 0);
  const ctr =
    totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

  return {
    impressions: totalImpressions,
    clicks: totalClicks,
    ctr,
  };
};
