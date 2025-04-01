import mongoose from "mongoose";
import Contact from "../models/contact.model.js";
import { formatContact, sendError, sendSuccess } from "../utils/response.js";
import { emitContactEvent } from "../utils/socketioFunctions.js";

// Create a new contact request
export const createContact = async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;
    console.log(name);

    if (!name || !email || !subject || !message) {
      return sendError(res, 400, "All fields are required.");
    }

    const contact = new Contact({
      name,
      email,
      subject,
      message,
    });
    await contact.save();

    emitContactEvent("contactCreated", contact);

    return sendSuccess(
      res,
      201,
      "Contact request submitted successfully.",
      formatContact(contact._doc)
    );
  } catch (error) {
    next(error);
  }
};

// Get all contact requests
export const getContacts = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
      status, // Optional: to filter by status
    } = req.query;

    const skip = (page - 1) * limit;
    const query = {};

    // Optional: Filtering by status
    if (status && !["pending", "resolved"].includes(status)) {
      return sendError(
        res,
        400,
        "Invalid status format. Must be 'pending' or 'resolved'."
      );
    }

    if (search) {
      query.$or = [
        { name: { $regex: new RegExp(search, "i") } },
        { email: { $regex: new RegExp(search, "i") } },
        { subject: { $regex: new RegExp(search, "i") } },
        { message: { $regex: new RegExp(search, "i") } },
      ];
    }

    // Optional: Filter by status
    if (status) {
      query.status = status;
    }

    const contacts = await Contact.find(query)
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Contact.countDocuments(query);

    return sendSuccess(res, 200, "Contacts fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: contacts.map(formatContact),
    });
  } catch (error) {
    next(error);
  }
};

// Get a single contact request by ID
export const getContactById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Contact ID format.");
    }
    const contact = await Contact.findById(id);
    if (!contact) {
      return sendError(res, 404, "Contact not found.");
    }

    return sendSuccess(
      res,
      200,
      "Contact fetched successfully.",
      formatContact(contact._doc)
    );
  } catch (error) {
    next(error);
  }
};

// Update the status of a contact request
export const updateContactStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Contact ID format.");
    }
    const contact = await Contact.findById(id);
    if (!contact) {
      return sendError(res, 404, "Contact not found.");
    }

    if (!["pending", "resolved"].includes(status)) {
      return sendError(res, 400, "Invalid status value.");
    }

    // Status
    contact.status = status || contact.status;

    // Update contact
    await contact.save();

    return sendSuccess(
      res,
      200,
      "Contact status updated successfully.",
      formatContact(contact._doc)
    );
  } catch (error) {
    next(error);
  }
};

// Delete a contact request
export const deleteContact = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid Contact ID format.");
    }
    const contact = await Contact.findByIdAndDelete(id);
    if (!contact) {
      return sendError(res, 404, "Contact request not found.");
    }

    emitContactEvent("contactDeleted", id);

    return sendSuccess(res, 200, "Contact request deleted successfully.");
  } catch (error) {
    next(error);
  }
};
