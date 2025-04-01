import mongoose from "mongoose";
import AdPlacement from "../models/adPlacement.model.js";
import {
  formatAdPlacement,
  sendError,
  sendSuccess,
} from "../utils/response.js";
import { emitAdPlacementEvent } from "../utils/socketioFunctions.js";

export const createAdPlacement = async (req, res, next) => {
  try {
    const { name, location, dimensions, type } = req.body;

    // Name
    if (!name) {
      return sendError(res, 400, "Name is required.");
    }

    // Location
    if (!location) {
      return sendError(res, 400, "Location is required.");
    }

    // Dimensions,
    if (!dimensions) {
      return sendError(res, 400, "Dimension is required.");
    }

    // Type
    if (!type) {
      return sendError(res, 400, "Type is required.");
    }
    if (type && !["banner", "sidebar", "popup", "inline"].includes(type)) {
      return sendError(
        res,
        400,
        "Status must be 'banner' or 'sidebar' or 'popup' and 'inline'."
      );
    }

    // New ad placement
    const newAdPlacement = new AdPlacement({
      name,
      location,
      dimensions,
      type,
    });
    await newAdPlacement.save();

    // Socket event
    emitAdPlacementEvent("adPlacementCreated", newAdPlacement);

    return sendSuccess(
      res,
      201,
      "Ad placement created successfully.",
      formatAdPlacement(newAdPlacement._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const getAdPlacements = async (req, res, next) => {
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
        { name: { $regex: new RegExp(search, "i") } },
        { location: { $regex: new RegExp(search, "i") } },
      ];
    }

    const adPlacements = await AdPlacement.find(query)
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await AdPlacement.countDocuments(query);

    return sendSuccess(res, 200, "Ad placements fetched successfully.", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: adPlacements.map(formatAdPlacement),
    });
  } catch (error) {
    next(error);
  }
};

export const getAdPlacement = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Ad Placement ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Ad Placement ID foramt.");
    }
    const adPlacement = await AdPlacement.findById(id);
    if (!adPlacement) {
      return sendError(res, 404, "Ad placement not found.");
    }

    return sendSuccess(
      res,
      200,
      "Ad placement retrieved successfully.",
      formatAdPlacement(adPlacement._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const updateAdPlacement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, location, dimensions } = req.body;

    // Ad Placement ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Ad Placement ID format.");
    }
    const adPlacement = await AdPlacement.findById(id);
    if (!adPlacement) {
      return sendError(res, 404, "Ad placement not found.");
    }

    if (name) adPlacement.name = name;
    if (location) adPlacement.location = location;
    if (dimensions) adPlacement.dimensions = dimensions;

    // Update ad placement
    await adPlacement.save();

    // Socket event
    emitAdPlacementEvent("adPlacementUpdated", adPlacement);

    return sendSuccess(
      res,
      200,
      "Ad placement updated successfully.",
      formatAdPlacement(adPlacement._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const deleteAdPlacement = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Ad Placment ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Ad Placement ID foramt.");
    }
    const adPlacement = await AdPlacement.findByIdAndDelete(id);
    if (!adPlacement) {
      return sendError(res, 404, "Ad placement not found.");
    }

    // Socket event
    emitAdPlacementEvent("adPlacementDeleted", id);

    return sendSuccess(res, 200, "Ad placement deleted successfully.");
  } catch (error) {
    next(error);
  }
};

// Done
