import mongoose from "mongoose";
import Advertiser from "../models/advertiser.model.js";
import { sendSuccess, sendError, formatAdvertiser } from "../utils/response.js";
import { emitAdvertiserEvent } from "../utils/socketioFunctions.js";

export const createAdvertiser = async (req, res, next) => {
  try {
    const { name, email, company, website, phone } = req.body;

    // Name
    if (!name) {
      return sendError(res, 400, "Name is required.");
    }

    // Email
    if (!email) {
      return sendError(res, 400, "Email is required.");
    }
    const existingEmail = await Advertiser.findOne({
      email: { $regex: new RegExp(`^${email}$`, "i") },
    });
    if (existingEmail) {
      return sendError(res, 409, "Email already exists.");
    }

    // New advertiser
    const advertiser = new Advertiser({
      name,
      email,
      company,
      website,
      phone,
    });
    await advertiser.save();

    // Socket event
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
        { website: { $regex: new RegExp(search, "i") } },
        { phone: { $regex: new RegExp(search, "i") } },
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
      data: advertisers.map(formatAdvertiser),
    });
  } catch (error) {
    next(error);
  }
};

export const getAdvertiser = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Adversitser ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Advertiser ID format.");
    }
    const advertiser = await Advertiser.findById(id);
    if (!advertiser) {
      return sendError(res, 404, "Advertiser not found.");
    }

    return sendSuccess(
      res,
      200,
      "Advertiser fetched successfully.",
      formatAdvertiser(advertiser._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const updateAdvertiser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, company, website, phone } = req.body;

    // Advertiser ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Advertiser ID format.");
    }
    const advertiser = await Advertiser.findById(id);
    if (!advertiser) {
      return sendError(res, 404, "Advertiser not found.");
    }

    if (name) advertiser.name = name;
    if (email) advertiser.email = email;
    if (company) advertiser.company = company;
    if (website) advertiser.website = website;
    if (phone) advertiser.phone = phone;

    // Updated advertiser
    await advertiser.save();

    emitAdvertiserEvent("advertiserUpdated", advertiser);

    return sendSuccess(
      res,
      200,
      "Advertiser updated successfully",
      formatAdvertiser(advertiser._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const deleteAdvertiser = async (req, res, next) => {
  try {
    const { id } = req.params;

    //
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Advertiser ID format.");
    }
    const deletedAdvertiser = await Advertiser.findByIdAndDelete(id);
    if (!deletedAdvertiser) return sendError(res, 404, "Advertiser not found.");

    // Socket event
    emitAdvertiserEvent("advertiserDeleted", id);

    return sendSuccess(res, 200, "Advertiser deleted successfully");
  } catch (error) {
    next(error);
  }
};

//Done
