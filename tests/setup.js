import bcryptjs from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-super-secret-jwt-key-at-least-32-chars-long";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_DAYS = "30";
process.env.CORS_ORIGINS = "http://localhost:5173";

import { resetEnvCache } from "../server/config/env.js";
import Role from "../server/models/role.model.js";
import User from "../server/models/user.model.js";
import { signAccessToken } from "../server/services/auth.service.js";

let mongoServer = null;

export const setupTestDatabase = async () => {
  resetEnvCache();
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  // Ensure all unique & compound indexes are built before running tests
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
};

export const clearTestDatabase = async () => {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
};

export const teardownTestDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
};

export const seedBaseData = async () => {
  const [adminRole, editorRole, authorRole, userRole] = await Role.create([
    {
      name: "Admin",
      slug: "admin",
      description: "Full system access",
      isSystem: true,
      status: "active",
      permissions: [
        { resource: "roles", actions: ["create", "read", "update", "delete"] },
        { resource: "users", actions: ["create", "read", "update", "delete"] },
        { resource: "categories", actions: ["create", "read", "update", "delete"] },
        { resource: "articles", actions: ["create", "read", "update", "delete"] },
        { resource: "comments", actions: ["create", "read", "update", "delete"] },
        { resource: "advertisers", actions: ["create", "read", "update", "delete"] },
        { resource: "ads", actions: ["create", "read", "update", "delete"] },
        { resource: "adPlacements", actions: ["create", "read", "update", "delete"] },
        { resource: "contacts", actions: ["create", "read", "update", "delete"] },
        { resource: "analytics", actions: ["read"] },
      ],
    },
    {
      name: "Editor",
      slug: "editor",
      description: "Editorial access",
      isSystem: true,
      status: "active",
      permissions: [
        { resource: "categories", actions: ["create", "read", "update"] },
        { resource: "articles", actions: ["create", "read", "update", "delete"] },
        { resource: "comments", actions: ["create", "read", "update", "delete"] },
        { resource: "analytics", actions: ["read"] },
      ],
    },
    {
      name: "Author",
      slug: "author",
      description: "Author access",
      isSystem: true,
      status: "active",
      permissions: [
        { resource: "articles", actions: ["create", "read", "update", "delete"] },
        { resource: "comments", actions: ["create", "read", "update", "delete"] },
      ],
    },
    {
      name: "User",
      slug: "user",
      description: "Standard user",
      isSystem: true,
      status: "active",
      permissions: [
        { resource: "users", actions: ["update"] },
        { resource: "comments", actions: ["create", "read", "update", "delete"] },
      ],
    },
  ]);

  const hashedPassword = await bcryptjs.hash("Password123!", 10);

  const [adminUser, authorUser, normalUser] = await User.create([
    {
      name: "Site Admin",
      username: "siteadmin",
      email: "admin@example.com",
      password: hashedPassword,
      avatar: "https://example.com/admin.png",
      roleId: adminRole._id,
      status: "active",
    },
    {
      name: "Jane Author",
      username: "janeauthor",
      email: "author@example.com",
      password: hashedPassword,
      avatar: "https://example.com/author.png",
      roleId: authorRole._id,
      status: "active",
    },
    {
      name: "John Reader",
      username: "johnreader",
      email: "reader@example.com",
      password: hashedPassword,
      avatar: "https://example.com/reader.png",
      roleId: userRole._id,
      status: "active",
    },
  ]);

  return {
    roles: { adminRole, editorRole, authorRole, userRole },
    users: { adminUser, authorUser, normalUser },
    tokens: {
      adminToken: signAccessToken(adminUser._id),
      authorToken: signAccessToken(authorUser._id),
      userToken: signAccessToken(normalUser._id),
    },
  };
};
