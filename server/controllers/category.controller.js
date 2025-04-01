import mongoose from "mongoose";
import slugify from "slugify";
import Category from "../models/category.model.js";
import { formatCategory, sendError, sendSuccess } from "../utils/response.js";
import { emitCategoryEvent } from "../utils/socketioFunctions.js";

export const createCategory = async (req, res, next) => {
  try {
    const { name, description, image, status } = req.body;

    //Name
    if (!name) {
      return sendError(res, 400, "Name is required.");
    }
    const existingName = await Category.findOne({
      name: { $regex: new RegExp(`^${name}$`, "i") },
    });
    if (existingName) {
      return sendError(res, 409, "Category name already exists.");
    }

    //Slug
    const slug = slugify(name, { lower: true, strict: true, trim: true });
    const existingSlug = await Category.findOne({
      slug: { $regex: new RegExp(`^${slug}$`, "i") },
    });
    if (existingSlug) {
      return sendError(res, 409, "Category slug already exists.");
    }

    //Image
    if (!image) {
      return sendError(res, 400, "Image is required.");
    }

    //Status
    if (status && !["active", "inactive"].includes(status)) {
      return sendError(res, 400, "Status must be 'active' or 'inactive'");
    }
    const newCategoryStatus = status || "active";

    //New category
    const category = new Category({
      name,
      slug,
      description,
      image,
      status: newCategoryStatus,
    });
    await category.save();

    //Socket event
    emitCategoryEvent("categoryCreated", category);

    return sendSuccess(
      res,
      201,
      "Category created successfully",
      formatCategory(category._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const getCategories = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
      slug,
    } = req.query;

    const skip = (page - 1) * limit;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: new RegExp(search, "i") } },
        { slug: { $regex: new RegExp(search, "i") } },
        { description: { $regex: new RegExp(search, "i") } },
      ];
    }

    if (slug) {
      query.slug = slug;
    }

    const categories = await Category.find(query)
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Category.countDocuments(query);

    return sendSuccess(res, 200, "Categories fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: categories.map(formatCategory),
    });
  } catch (error) {
    next(error);
  }
};

export const getCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Category ID format.");
    }

    const category = await Category.findById(id);
    if (!category) {
      return sendError(res, 404, "Category not found.");
    }

    return sendSuccess(
      res,
      200,
      "Category fetched successfully.",
      formatCategory(category._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, image, status } = req.body;

    // Category ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid category ID format.");
    }
    const category = await Category.findById(id);
    if (!category) {
      return sendError(res, 404, "Category not found.");
    }

    // Name and Slug
    if (name && name !== category.name) {
      const existingName = await Category.findOne({
        name: { $regex: new RegExp(`^${name}$`, "i") },
      });
      if (existingName) {
        return sendError(res, 409, "Category name already exists.");
      }
      category.slug = slugify(name, { lower: true, strict: true, trim: true });
    }
    if (name) category.name = name;

    // Description
    if (description) category.description = description;

    // Image
    if (image) category.image = image;

    // Status
    if (status && !["active", "inactive"].includes(status)) {
      return sendError(res, 400, "Status must be 'active' or 'inactive'.");
    }
    if (status) category.status = status;

    // Update category
    await category.save();

    // Socket event
    emitCategoryEvent("categoryUpdated", category);

    return sendSuccess(
      res,
      200,
      "Category updated successfully.",
      formatCategory(category._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Category ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Category ID format.");
    }
    const category = await Category.findByIdAndDelete(id);
    if (!category) {
      return sendError(res, 404, "Category not found.");
    }

    // Socket Event
    emitCategoryEvent("categoryDeleted", id);

    return sendSuccess(res, 200, "Category deleted successfully.");
  } catch (error) {
    next(error);
  }
};

//Done
