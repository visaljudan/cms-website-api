import mongoose from "mongoose";
import Ad from "../models/ad.model.js";
import Advertiser from "../models/advertiser.model.js";
import { sendSuccess, sendError, formatAd } from "../utils/response.js";
import { emitAdEvent } from "../utils/socketioFunctions.js";
import AdPlacement from "../models/adPlacement.model.js";

export const createAd = async (req, res, next) => {
  try {
    const {
      advertiserId,
      adPlacementId,
      title,
      description,
      image,
      targetUrl,
      type,
      placement,
      startDate,
      endDate,
      budget,
      status,
    } = req.body;

    if (
      !advertiserId ||
      !adPlacementId ||
      !title ||
      !image ||
      !targetUrl ||
      !type ||
      !placement ||
      !startDate ||
      !endDate ||
      !budget
    ) {
      return sendError(res, 400, "All fields are required.");
    }

    console.log(adPlacementId);

    // Advertiser Id
    if (!mongoose.Types.ObjectId.isValid(advertiserId)) {
      return sendError(res, 400, "Invalid Advertiser ID format.");
    }
    const advertiser = await Advertiser.findById(advertiserId);
    if (!advertiser) {
      return sendError(res, 404, "Advertiser not found.");
    }

    // Ad Placement Id
    if (!mongoose.Types.ObjectId.isValid(adPlacementId)) {
      return sendError(res, 400, "Invalid Ad Placement ID format.");
    }
    const adPlacement = await AdPlacement.findById(adPlacementId);
    if (!adPlacement) {
      return sendError(res, 404, "Ad Placement ID not found.");
    }

    // Type
    if (type && !["banner", "video", "popup", "native"].includes(type)) {
      return sendError(
        res,
        400,
        "Type must be 'banner', 'video', 'popup' and 'native'"
      );
    }

    // Placement
    if (
      placement &&
      !["header", "sidebar", "footer", "article", "popup"].includes(placement)
    ) {
      return sendError(
        res,
        400,
        "Placement must be 'header', 'sidebar', 'footer', 'article' and 'popup'."
      );
    }

    // Status
    if (status && !["active", "paused"].includes(status)) {
      return sendError(res, 400, "Placement must be 'active' and 'paused'.");
    }

    // New Ad
    const newAd = new Ad({
      advertiserId,
      adPlacementId,
      title,
      description,
      image,
      targetUrl,
      type,
      placement,
      startDate,
      endDate,
      budget,
      status,
    });
    await newAd.save();

    // Socket event
    emitAdEvent("adCreated", newAd);

    // Populate
    const populatedAd = await Ad.findById(newAd._id)
      .populate("advertiserId", "name company email phone webiste")
      .populate("adPlacementId", "name location type dimensions");

    return sendSuccess(
      res,
      201,
      "Ad created successfully",
      formatAd(populatedAd._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const getAds = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
      advertiserId,
      adPlacementId,
      type,
      placement,
      status,
      startDate,
      endDate,
    } = req.query;

    const skip = (page - 1) * limit;
    const query = {};

    if (search) {
      query.$or = [
        { title: { $regex: new RegExp(search, "i") } },
        { description: { $regex: new RegExp(search, "i") } },
        { budget: { $regex: new RegExp(search, "i") } },
      ];
    }

    if (advertiserId) {
      query.advertiserId = advertiserId;
    }

    if (adPlacementId) {
      query.adPlacementId = adPlacementId;
    }

    if (type) {
      query.type = type;
    }

    if (placement) {
      query.placement = placement;
    }

    if (status) {
      query.status = status;
    }

    if (startDate) {
      query.startDate = startDate;
    }

    if (endDate) {
      query.endDate = endDate;
    }

    const ads = await Ad.find(query)
      .populate("advertiserId", "name company email phone webiste")
      .populate("adPlacementId", "name location type dimensions")
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Ad.countDocuments(query);

    return sendSuccess(res, 200, "Ads fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: ads.map(formatAd),
    });
  } catch (error) {
    next(error);
  }
};

export const getAd = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Ad ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Ad ID format.");
    }
    const ad = await Ad.findById(id);
    if (!ad) {
      return sendError(res, 404, "Ad not found.");
    }

    // Populate
    const populatedAd = await Ad.findById(id)
      .populate("advertiserId", "name company email phone webiste")
      .populate("adPlacementId", "name location type dimensions");

    return sendSuccess(
      res,
      200,
      "Ad fetched successfully",
      formatAd(populatedAd._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const updateAd = async (req, res, next) => {
  try {
    const {
      advertiserId,
      adPlacementId,
      title,
      description,
      image,
      targetUrl,
      type,
      placement,
      startDate,
      endDate,
      budget,
      status,
    } = req.body;
    const { id } = req.params;

    // Ad ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Ad ID format.");
    }
    const ad = await Ad.findById(id);
    if (!ad) {
      return sendError(res, 404, "Ad not found.");
    }

    // Advertiser Id
    if (advertiserId) {
      if (!mongoose.Types.ObjectId.isValid(advertiserId)) {
        return sendError(res, 400, "Invalid Advertiser ID format.");
      }
      const advertiser = await Advertiser.findById(advertiserId);
      if (!advertiser) {
        return sendError(res, 404, "Advertiser not found.");
      }
      ad.advertiserId = advertiserId;
    }

    // Ad Placement Id
    if (adPlacementId) {
      if (!mongoose.Types.ObjectId.isValid(adPlacementId)) {
        return sendError(res, 400, "Invalid Ad Placement ID format.");
      }
      const adPlacement = await AdPlacement.findById(adPlacementId);
      if (!adPlacement) {
        return sendError(res, 404, "Ad Placement ID not found.");
      }
      ad.adPlacementId = adPlacementId;
    }

    if (title) ad.title = title;
    if (description) ad.description = description;
    if (image) ad.image = image;
    if (targetUrl) ad.targetUrl = targetUrl;
    if (type) ad.type = type;
    if (placement) ad.placement = placement;
    if (startDate) ad.startDate = startDate;
    if (endDate) ad.endDate = endDate;
    if (budget) ad.budget = budget;
    if (status) ad.status = status;

    // Save the updated ad
    await ad.save();

    // Populate
    const populatedAd = await Ad.findById(id)
      .populate("advertiserId", "name company email phone webiste")
      .populate("adPlacementId", "name location type dimensions");

    // Emit event
    emitAdEvent("adUpdated", populatedAd);

    return sendSuccess(res, 200, "Ad updated successfully", formatAd(ad._doc));
  } catch (error) {
    next(error);
  }
};

export const deleteAd = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Ad ID
    const deletedAd = await Ad.findByIdAndDelete(id);
    if (!deletedAd) {
      return sendError(res, 404, "Ad not found.");
    }

    // Socket event
    emitAdEvent("adDeleted", id);

    return sendSuccess(res, 200, "Ad deleted successfully");
  } catch (error) {
    next(error);
  }
};

// Done
