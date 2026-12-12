import { z } from "zod";
import { objectIdSchema, paginationQuerySchema, safeUrlSchema } from "../utils/query.js";
import { mediaFileIdSchema } from "./media.schema.js";

const articleStatuses = ["draft", "published", "archived"];

export const createArticleSchema = {
  body: z.object({
    categoryId: objectIdSchema,
    title: z.string({ required_error: "Title is required." }).trim().min(1).max(250),
    content: z.string({ required_error: "Content is required." }).trim().min(1),
    excerpt: z.string({ required_error: "Excerpt is required." }).trim().min(1).max(1000),
    tags: z.array(z.string().trim().min(1).max(50)).min(1, "At least one tag is required.").max(20),
    thumbnail: safeUrlSchema,
    thumbnailFileId: mediaFileIdSchema.nullable().optional(),
    status: z.enum(articleStatuses).optional().default("draft"),
    isFeatured: z.boolean().optional().default(false),
  }),
};

export const getArticlesSchema = {
  query: paginationQuerySchema.extend({
    articleId: z.coerce.number().int().min(1).optional(),
    userId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    categorySlug: z.string().trim().toLowerCase().optional(),
    status: z.enum(articleStatuses).optional(),
    isFeatured: z.enum(["true", "false"]).optional(),
    filter: z.enum(["thisMonth", "thisWeek", "today"]).optional(),
    publishedAfter: z.coerce.date().optional(),
  }),
};

export const articleLookupParamSchema = {
  params: z.object({
    id: z.string().trim().min(1, "Article ID is required."),
  }),
};

export const articleIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateArticleSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    categoryId: objectIdSchema.optional(),
    title: z.string().trim().min(1).max(250).optional(),
    content: z.string().trim().min(1).optional(),
    excerpt: z.string().trim().min(1).max(1000).optional(),
    tags: z.array(z.string().trim().min(1).max(50)).min(1).max(20).optional(),
    thumbnail: safeUrlSchema.optional(),
    thumbnailFileId: mediaFileIdSchema.nullable().optional(),
    status: z.enum(articleStatuses).optional(),
    isFeatured: z.boolean().optional(),
  }),
};

export const trackArticleEventSchema = {
  body: z.object({
    articleId: objectIdSchema,
    eventType: z.enum(["view", "share", "read", "like"]),
    sessionId: z.string().trim().min(8).max(128).optional(),
    metadata: z
      .object({
        timeSpentMs: z.number().min(0).max(3_600_000).optional(),
        scrollDepth: z.number().min(0).max(100).optional(),
        shareChannel: z.string().trim().max(40).optional(),
      })
      .strict()
      .optional()
      .default({}),
  }),
};

export const articleStatsParamSchema = {
  params: z.object({
    articleId: objectIdSchema,
  }),
};
