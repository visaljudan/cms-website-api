import mongoose from "mongoose";
import Ad from "../models/ad.model.js";
import Advertiser from "../models/advertiser.model.js";
import { sendSuccess, sendError } from "../utils/response.js";
import { emitAdEvent } from "../utils/socketioFunctions.js";

export const createAd = async (req, res, next) => {
  try {
    const {
      advertiserId,
      title,
      image,
      targetUrl,
      type,
      placement,
      startDate,
      endDate,
      budget,
    } = req.body;

    if (
      !advertiserId ||
      !title ||
      !image ||
      !targetUrl ||
      !type ||
      !placement ||
      !startDate ||
      !endDate ||
      !budget
    ) {
      return sendError(res, 400, "All fields are required");
    }

    //Advertiser Id
    if (!mongoose.Types.ObjectId.isValid(advertiserId)) {
      return sendError(res, 400, "Invalid Advertiser ID");
    }
    const advertiser = await Advertiser.findById(advertiserId);
    if (!advertiser) return sendError(res, 404, "Advertiser not found");

    //Type and Placement
    if (type && !["banner", "video", "popup", "native"].includes(type)) {
      return sendError(
        res,
        400,
        "Type must be 'banner', 'video', 'popup' and 'native'"
      );
    }

    if (
      placement &&
      !["header", "sidebar", "footer", "article", "popup"].includes(placement)
    ) {
      return sendError(
        res,
        400,
        "Placement must be 'header', 'sidebar', 'footer', 'article' and 'popup'"
      );
    }

    const ad = new Ad({
      advertiserId,
      title,
      image,
      targetUrl,
      type,
      placement,
      startDate,
      endDate,
      budget,
    });
    await ad.save();

    emitAdEvent("adCreated", ad);

    return sendSuccess(res, 201, "Ad created successfully", ad);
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
    } = req.query;

    const skip = (page - 1) * limit;

    const query = {};
    if (search) {
      query.$or = [
        { title: { $regex: new RegExp(search, "i") } },
        { description: { $regex: new RegExp(search, "i") } },
        { advertiserName: { $regex: new RegExp(search, "i") } },
      ];
    }

    const ads = await Ad.find(query)
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit))
      .populate("advertiserId", "name company email");

    const total = await Ad.countDocuments(query);

    return sendSuccess(res, 200, "Ads fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: ads,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdById = async (req, res, next) => {
  try {
    const ad = await Ad.findById(req.params.id).populate(
      "advertiserId",
      "name company email"
    );
    if (!ad) return sendError(res, 404, "Ad not found");

    return sendSuccess(res, 200, "Ad fetched successfully", ad);
  } catch (error) {
    next(error);
  }
};

export const updateAd = async (req, res, next) => {
  try {
    const {
      advertiserId,
      title,
      image,
      targetUrl,
      type,
      placement,
      startDate,
      endDate,
      budget,
    } = req.body;

    const updatedAd = await Ad.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });

    if (!updatedAd) return sendError(res, 404, "Ad not found");
    emitAdEvent("adUpdated", updatedAd);

    return sendSuccess(res, 200, "Ad updated successfully", updatedAd);
  } catch (error) {
    next(error);
  }
};

export const deleteAd = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deletedAd = await Ad.findByIdAndDelete(req.params.id);
    if (!deletedAd) return sendError(res, 404, "Ad not found");

    emitAdEvent("adDeleted", id);
    return sendSuccess(res, 200, "Ad deleted successfully");
  } catch (error) {
    next(error);
  }
};
