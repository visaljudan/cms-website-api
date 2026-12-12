import { z } from "zod";
import { objectIdSchema, paginationQuerySchema, safeUrlSchema } from "../utils/query.js";
import { mediaFileIdSchema } from "./media.schema.js";

const adTypes = ["banner", "video", "popup", "native"];
const adPlacements = ["header", "sidebar", "footer", "article", "popup"];
const adPlacementTypes = ["banner", "sidebar", "popup", "inline"];
const adStatuses = ["active", "paused"];

export const createAdvertiserSchema = {
  body: z.object({
    name: z.string({ required_error: "Name is required." }).trim().min(1).max(150),
    email: z
      .string({ required_error: "Email is required." })
      .trim()
      .toLowerCase()
      .email("Invalid email format."),
    company: z.string().trim().max(150).optional().default(""),
    website: safeUrlSchema.or(z.literal("")).optional().default(""),
    phone: z.string().trim().max(40).optional().default(""),
  }),
};

export const updateAdvertiserSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(1).max(150).optional(),
    email: z.string().trim().toLowerCase().email("Invalid email format.").optional(),
    company: z.string().trim().max(150).optional(),
    website: safeUrlSchema.or(z.literal("")).optional(),
    phone: z.string().trim().max(40).optional(),
  }),
};

export const advertiserIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const getAdvertisersSchema = {
  query: paginationQuerySchema,
};

export const createAdPlacementSchema = {
  body: z.object({
    name: z.string({ required_error: "Name is required." }).trim().min(1).max(120),
    location: z.string({ required_error: "Location is required." }).trim().min(1).max(120),
    dimensions: z.string({ required_error: "Dimensions are required." }).trim().min(1).max(60),
    type: z.enum(adPlacementTypes),
  }),
};

export const updateAdPlacementSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    location: z.string().trim().min(1).max(120).optional(),
    dimensions: z.string().trim().min(1).max(60).optional(),
    type: z.enum(adPlacementTypes).optional(),
  }),
};

export const adPlacementIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const getAdPlacementsSchema = {
  query: paginationQuerySchema.extend({
    type: z.enum(adPlacementTypes).optional(),
  }),
};

export const createAdSchema = {
  body: z
    .object({
      advertiserId: objectIdSchema,
      adPlacementId: objectIdSchema,
      title: z.string({ required_error: "Title is required." }).trim().min(1).max(200),
      description: z.string().trim().max(1000).optional().default(""),
      image: safeUrlSchema,
      imageFileId: mediaFileIdSchema.nullable().optional(),
      targetUrl: safeUrlSchema,
      type: z.enum(adTypes),
      placement: z.enum(adPlacements),
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      budget: z.coerce.number().positive("Budget must be greater than 0."),
      status: z.enum(adStatuses).optional().default("active"),
    })
    .refine((data) => data.endDate > data.startDate, {
      message: "endDate must be later than startDate.",
      path: ["endDate"],
    }),
};

export const updateAdSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    advertiserId: objectIdSchema.optional(),
    adPlacementId: objectIdSchema.optional(),
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(1000).optional(),
    image: safeUrlSchema.optional(),
    imageFileId: mediaFileIdSchema.nullable().optional(),
    targetUrl: safeUrlSchema.optional(),
    type: z.enum(adTypes).optional(),
    placement: z.enum(adPlacements).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    budget: z.coerce.number().positive("Budget must be greater than 0.").optional(),
    status: z.enum(adStatuses).optional(),
  }),
};

export const adIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const getAdsSchema = {
  query: paginationQuerySchema.extend({
    advertiserId: objectIdSchema.optional(),
    adPlacementId: objectIdSchema.optional(),
    type: z.enum(adTypes).optional(),
    placement: z.enum(adPlacements).optional(),
    status: z.enum(adStatuses).optional(),
    activeNow: z.enum(["true", "false"]).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  }),
};

export const trackAdEventSchema = {
  body: z.object({
    adId: objectIdSchema,
    eventType: z.enum(["impression", "click"]),
    sessionId: z.string().trim().min(8).max(128).optional(),
  }),
};

export const createContactSchema = {
  body: z.object({
    name: z.string({ required_error: "Name is required." }).trim().min(1).max(150),
    email: z
      .string({ required_error: "Email is required." })
      .trim()
      .toLowerCase()
      .email("Invalid email format."),
    subject: z.string({ required_error: "Subject is required." }).trim().min(1).max(200),
    message: z.string({ required_error: "Message is required." }).trim().min(1).max(5000),
  }),
};

export const getContactsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(["pending", "resolved"]).optional(),
  }),
};

export const contactIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const updateContactStatusSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(["pending", "resolved"]),
  }),
};
