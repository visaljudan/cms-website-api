import { z } from "zod";
import { objectIdSchema, paginationQuerySchema, safeUrlSchema } from "../utils/query.js";
import { mediaFileIdSchema } from "./media.schema.js";

const userStatuses = ["active", "inactive", "pending", "suspended", "banned", "deleted"];

export const createUserSchema = {
  body: z.object({
    name: z.string({ required_error: "Name is required." }).trim().min(1).max(120),
    username: z
      .string({ required_error: "Username is required." })
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(
        /^[a-z0-9_.-]+$/,
        "Username may only contain lowercase letters, numbers, '.', '_', '-'."
      ),
    email: z
      .string({ required_error: "Email is required." })
      .trim()
      .toLowerCase()
      .email("Invalid email format."),
    password: z
      .string({ required_error: "Password is required." })
      .min(8, "Password must be at least 8 characters long.")
      .max(128),
    avatar: safeUrlSchema.optional(),
    avatarFileId: mediaFileIdSchema.nullable().optional(),
    cover: safeUrlSchema.or(z.literal("")).optional(),
    bio: z.string().trim().max(1000).optional(),
    roleId: objectIdSchema.optional(),
    status: z.enum(userStatuses).optional().default("active"),
  }),
};

export const getUsersSchema = {
  query: paginationQuerySchema.extend({
    roleId: objectIdSchema.optional(),
    roleSlug: z.string().trim().toLowerCase().optional(),
    roleStatus: z.enum(["active", "inactive"]).optional(),
    status: z.enum(userStatuses).optional(),
    noUserId: objectIdSchema.optional(),
    admin: z.enum(["true", "false"]).optional(),
  }),
};

export const userIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateUserSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(
        /^[a-z0-9_.-]+$/,
        "Username may only contain lowercase letters, numbers, '.', '_', '-'."
      )
      .optional(),
    email: z.string().trim().toLowerCase().email("Invalid email format.").optional(),
    avatar: safeUrlSchema.optional(),
    avatarFileId: mediaFileIdSchema.nullable().optional(),
    cover: safeUrlSchema.or(z.literal("")).optional(),
    bio: z.string().trim().max(1000).optional(),
    password: z.string().min(8, "Password must be at least 8 characters long.").max(128).optional(),
    roleId: objectIdSchema.optional(),
    status: z.enum(userStatuses).optional(),
  }),
};
