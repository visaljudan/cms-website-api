import mongoose from "mongoose";
import { z } from "zod";

export const escapeRegex = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const buildPagination = ({ page = 1, limit = 10, maxLimit = 100 } = {}) => {
  const parsedPage = Number.parseInt(page, 10);
  const parsedLimit = Number.parseInt(limit, 10);

  const safePage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const safeLimit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, maxLimit) : 10;

  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
};

export const buildSort = ({
  sort = "createdAt",
  order = "desc",
  allowedFields = ["createdAt"],
  defaultField = "createdAt",
} = {}) => {
  const sortField = allowedFields.includes(sort) ? sort : defaultField;
  const sortDirection = String(order).toLowerCase() === "asc" ? 1 : -1;
  return { [sortField]: sortDirection };
};

export const isValidObjectId = (value) =>
  typeof value === "string" &&
  mongoose.Types.ObjectId.isValid(value) &&
  /^[a-fA-F0-9]{24}$/.test(value);

export const objectIdSchema = z
  .string({ required_error: "ID is required" })
  .trim()
  .refine((val) => isValidObjectId(val), { message: "Invalid ID format" });

export const safeUrlSchema = z
  .string()
  .trim()
  .url("Invalid URL format")
  .refine((val) => /^https?:\/\//i.test(val), {
    message: "URL must start with http:// or https://",
  });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sort: z.string().trim().optional(),
  order: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().trim().max(200).optional().default(""),
});
