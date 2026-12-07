import mongoose from "mongoose";
import { BadRequestError, NotFoundError } from "../core/errors.js";
import Ad from "../models/ad.model.js";
import AdTracking from "../models/adTracking.model.js";

const AD_DEDUP_WINDOW_MS = {
  impression: 5 * 60 * 1000, // 5 minutes
  click: 60 * 1000, // 60 seconds
};

export const recordAdEvent = async (
  { adId, eventType },
  { userId = null, ipAddress = "unknown", userAgent = "unknown" } = {}
) => {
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

  const windowMs = AD_DEDUP_WINDOW_MS[eventType] || 60 * 1000;
  const cutoff = new Date(Date.now() - windowMs);

  const duplicate = await AdTracking.exists({
    adId,
    eventType,
    ipAddress,
    createdAt: { $gte: cutoff },
  });

  if (duplicate) {
    return { tracked: false, deduplicated: true };
  }

  await AdTracking.create({
    adId,
    userId,
    eventType,
    ipAddress,
    userAgent: userAgent || "unknown",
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

  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;

  return {
    impressions,
    clicks,
    ctr,
  };
};
