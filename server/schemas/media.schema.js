import { z } from "zod";
import { safeUrlSchema } from "../utils/query.js";

export const ALLOWED_UPLOAD_FOLDERS = ["articles", "category", "ads", "avatar"];

export const mediaFileIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid ImageKit file ID format.");

export const mediaAuthQuerySchema = {
  query: z.object({
    folder: z.enum(ALLOWED_UPLOAD_FOLDERS).optional().default("articles"),
  }),
};

export const registerMediaSchema = {
  body: z.object({
    fileId: mediaFileIdSchema,
    url: safeUrlSchema,
    folder: z.enum(ALLOWED_UPLOAD_FOLDERS),
  }),
};

export const mediaFileIdParamSchema = {
  params: z.object({
    fileId: mediaFileIdSchema,
  }),
};
