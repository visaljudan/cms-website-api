import { z } from "zod";
import { objectIdSchema, paginationQuerySchema, safeUrlSchema } from "../utils/query.js";
import { mediaFileIdSchema } from "./media.schema.js";

export const createCategorySchema = {
  body: z.object({
    name: z
      .string({ required_error: "Name is required." })
      .trim()
      .min(1, "Name is required.")
      .max(100),
    description: z.string().trim().max(1000).optional().default(""),
    image: safeUrlSchema,
    imageFileId: mediaFileIdSchema.nullable().optional(),
    status: z.enum(["active", "inactive"]).optional().default("active"),
  }),
};

export const getCategoriesSchema = {
  query: paginationQuerySchema.extend({
    slug: z.string().trim().toLowerCase().optional(),
    status: z.enum(["active", "inactive"]).optional(),
  }),
};

export const categoryIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateCategorySchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(1000).optional(),
    image: safeUrlSchema.optional(),
    imageFileId: mediaFileIdSchema.nullable().optional(),
    status: z.enum(["active", "inactive"]).optional(),
  }),
};
