import AdTracking from "../models/adTracking.model.js";
import { sendSuccess, sendError } from "../utils/response.js";

// ✅ Track an ad event (click or impression)
export const trackAdEvent = async (req, res, next) => {
  try {
    const { adId, eventType, ipAddress, userAgent } = req.body;

    if (!adId || !eventType)
      return sendError(res, 400, "Ad ID and event type are required");

    const trackingData = new AdTracking({
      adId,
      eventType,
      ipAddress,
      userAgent,
    });
    await trackingData.save();

    return sendSuccess(res, 201, "Ad event tracked successfully");
  } catch (error) {
    next(error);
  }
};

// ✅ Get ad tracking stats
export const getAdStats = async (req, res, next) => {
  try {
    const adId = req.params.id;

    const impressions = await AdTracking.countDocuments({
      adId,
      eventType: "impression",
    });
    const clicks = await AdTracking.countDocuments({
      adId,
      eventType: "click",
    });

    return sendSuccess(res, 200, "Ad statistics fetched successfully", {
      impressions,
      clicks,
    });
  } catch (error) {
    next(error);
  }
};
