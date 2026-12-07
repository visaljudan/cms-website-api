import { z } from "zod";
import { objectIdSchema, paginationQuerySchema } from "../utils/query.js";

export const createCommentSchema = {
  body: z.object({
    articleId: objectIdSchema,
    parentId: objectIdSchema.nullable().optional(),
    content: z
      .string({ required_error: "Content is required." })
      .trim()
      .min(1, "Content cannot be empty.")
      .max(5000),
  }),
};

export const getCommentsSchema = {
  query: paginationQuerySchema.extend({
    articleId: objectIdSchema.optional(),
    authorId: objectIdSchema.optional(),
    userId: objectIdSchema.optional(),
    parentId: objectIdSchema.optional(),
  }),
};

export const commentIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateCommentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    content: z
      .string({ required_error: "Content is required." })
      .trim()
      .min(1, "Content cannot be empty.")
      .max(5000),
  }),
};

export const likeCommentBodySchema = {
  body: z.object({
    commentId: objectIdSchema,
  }),
};

export const unlikeCommentParamSchema = {
  params: z.object({
    commentId: objectIdSchema,
  }),
};

export const getLikedCommentsSchema = {
  query: paginationQuerySchema.extend({
    commentId: objectIdSchema.optional(),
  }),
};

export const saveArticleBodySchema = {
  body: z.object({
    articleId: objectIdSchema,
  }),
};

export const unsaveArticleParamSchema = {
  params: z.object({
    articleId: objectIdSchema,
  }),
};

export const getSavedArticlesSchema = {
  query: paginationQuerySchema.extend({
    articleId: objectIdSchema.optional(),
  }),
};
