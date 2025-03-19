import Advertiser from "../models/advertiser.model.js";
import { sendSuccess, sendError } from "../utils/response.js";
import { emitAdvertiserEvent } from "../utils/socketioFunctions.js";

export const createAdvertiser = async (req, res, next) => {
  try {
    const { name, email, company, website, phone } = req.body;

    if (!name) return sendError(res, 400, "Name is required");

    if (!email) return sendError(res, 400, "Email is required");

    const advertiser = new Advertiser({ name, email, company, website, phone });
    await advertiser.save();

    emitAdvertiserEvent("advertiserCreated", advertiser);
    return sendSuccess(res, 201, "Advertiser created successfully", advertiser);
  } catch (error) {
    next(error);
  }
};

export const getAdvertisers = async (req, res, next) => {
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
        { company: { $regex: new RegExp(search, "i") } },
        { email: { $regex: new RegExp(search, "i") } },
      ];
    }

    const advertisers = await Advertiser.find(query)
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Advertiser.countDocuments(query);

    return sendSuccess(res, 200, "Advertisers fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: advertisers,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdvertiser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const advertiser = await Advertiser.findById(id);
    if (!advertiser) return sendError(res, 404, "Advertiser not found");

    return sendSuccess(res, 200, "Advertiser fetched successfully", advertiser);
  } catch (error) {
    next(error);
  }
};

export const updateAdvertiser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updatedAdvertiser = await Advertiser.findByIdAndUpdate(id, req.body, {
      new: true,
    });
    if (!updatedAdvertiser) return sendError(res, 404, "Advertiser not found");

    return sendSuccess(
      res,
      200,
      "Advertiser updated successfully",
      updatedAdvertiser
    );
  } catch (error) {
    next(error);
  }
};

export const deleteAdvertiser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deletedAdvertiser = await Advertiser.findByIdAndDelete(id);

    if (!deletedAdvertiser) return sendError(res, 404, "Advertiser not found");

    emitAdvertiserEvent("advertiserDeleted", id);
    return sendSuccess(res, 200, "Advertiser deleted successfully");
  } catch (error) {
    next(error);
  }
};
