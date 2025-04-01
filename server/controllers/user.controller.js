import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import Role from "../models/role.model.js";
import { formatUser, sendError, sendSuccess } from "../utils/response.js";
import { emitUserEvent } from "../utils/socketioFunctions.js";

export const getUsers = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = "createdAt",
      order = "desc",
      search = "",
      roleId,
      roleSlug,
      roleStatus,
      status,
      noUserId,
      admin,
    } = req.query;

    const skip = (page - 1) * limit;
    const query = {};

    // Validate `noUserId`
    if (noUserId && !mongoose.Types.ObjectId.isValid(noUserId)) {
      return sendError(res, 400, "Invalid noUserId format.");
    }

    // Exclude a specific user ID
    if (noUserId) {
      query._id = { $ne: noUserId };
    }

    // Validate `roleId`
    if (roleId) {
      if (!mongoose.Types.ObjectId.isValid(roleId)) {
        return sendError(res, 400, "Invalid Role ID format.");
      }
      const role = await Role.findById(roleId);
      if (!role) {
        return sendError(res, 404, "Role not found.");
      }
      query.roleId = roleId;
    }

    // Validate `roleSlug`
    if (roleSlug) {
      const role = await Role.findOne({ slug: roleSlug }).select("_id");
      if (!role) {
        return sendError(res, 404, "Role not found.");
      }
      query.roleId = role._id;
    }

    // Validate `roleStatus`
    if (roleStatus && !["active", "inactive"].includes(roleStatus)) {
      return sendError(res, 400, "Role status must be 'active' or 'inactive'.");
    }

    // Validate `status`
    if (
      status &&
      ![
        "active",
        "inactive",
        "pending",
        "suspended",
        "banned",
        "deleted",
      ].includes(status)
    ) {
      return sendError(
        res,
        400,
        "Status must be 'active', 'inactive', 'pending', 'suspended', 'banned', or 'deleted'."
      );
    }

    // Search filter
    if (search) {
      query.$or = [
        { name: { $regex: new RegExp(search, "i") } },
        { username: { $regex: new RegExp(search, "i") } },
        { email: { $regex: new RegExp(search, "i") } },
      ];
    }

    // Filter users by role status
    if (roleStatus) {
      const rolesWithStatus = await Role.find({ status: roleStatus }).select(
        "_id"
      );
      const roleIds = rolesWithStatus.map((role) => role._id.toString());
      query.roleId = { $in: roleIds };
    }

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Fetch users with roles
    const users = await User.find(query)
      .populate("roleId", "name slug permissions status") // Populate role details
      .sort({ [sort]: order === "desc" ? -1 : 1 })
      .skip(skip)
      .limit(Number(limit));

    // Filter users by `admin` flag based on `roleId.slug`
    let filteredUsers = users;
    if (admin !== undefined) {
      const isAdmin = admin === "true"; // Convert string to boolean
      filteredUsers = users.filter(
        (user) => (user.roleId?.slug === "admin") === isAdmin
      );
    }

    // Count total users after filtering
    const total = filteredUsers.length;

    return sendSuccess(res, 200, "Users fetched successfully", {
      total,
      page: Number(page),
      limit: Number(limit),
      data: filteredUsers.map(formatUser),
    });
  } catch (error) {
    next(error);
  }
};

export const getUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid User ID format.");
    }

    const user = await User.findById(id);
    if (!user) {
      return sendError(res, 404, "User not found.");
    }

    const populatedUser = await User.findById(user._id).populate(
      "roleId",
      "name slug permissions status"
    );

    return sendSuccess(
      res,
      200,
      "User details fetched successfully.",
      formatUser(populatedUser._doc)
    );
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, username, email, avatar, password, bio, roleId, status } =
      req.body;

    // User ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid user ID format.");
    }
    const user = await User.findById(id);
    if (!user) {
      return sendError(res, 404, "User not found.");
    }

    // Name
    if (name && name != user.name) {
      user.name = name;
    }

    // Username
    if (username && username !== user.username) {
      const existingUsername = await User.findOne({ username });
      if (existingUsername) {
        return sendError(res, 409, "Username already exists.");
      }
      user.username = username;
    }

    // Email
    if (email && email !== user.email) {
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        return sendError(res, 409, "Email already exists.");
      }
      user.email = email;
    }

    // Avatar
    if (avatar && avatar != user.avatar) {
      user.avatar = avatar;
    }

    // bio
    if (bio && bio != user.bio) {
      user.bio = bio;
    }

    // Password
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      user.password = hashedPassword;
    }

    // Role ID
    if (roleId && roleId !== user.roleId.toString()) {
      if (!mongoose.Types.ObjectId.isValid(roleId)) {
        return sendError(res, 400, "Invalid Role ID format.");
      }
      const role = await Role.findById(roleId);
      if (!role) {
        return sendError(res, 404, "Role not found.");
      }

      user.roleId = roleId;
    }

    //Status
    if (
      status &&
      ![
        "active",
        "inactive",
        "pending",
        "suspended",
        "banned",
        "deleted",
      ].includes(status)
    ) {
      return sendError(
        res,
        400,
        "Status must be 'active' or 'inactive' or 'pending' or 'suspended' or 'banned' abd 'deleted'."
      );
    }
    if (status && status !== user.status) {
      user.status = status;
    }

    //Update user
    await user.save();
    const populatedUser = await User.findById(user._id).populate(
      "roleId",
      "name slug permissions status"
    );

    const token = jwt.sign({ user: user._id }, process.env.JWT_SECRET);

    // Socket event
    emitUserEvent("userUpdated", populatedUser);

    return sendSuccess(res, 200, "User updated successfully", {
      user: populatedUser,
      token,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    // User ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, "Invalid User ID format.");
    }
    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return sendError(res, 404, "User not found");
    }

    // Socket event
    emitUserEvent("userDeleted", id);

    return sendSuccess(res, 200, "User deleted successfully.");
  } catch (error) {
    next(error);
  }
};

//Done
