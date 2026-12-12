import { z } from "zod";
import { objectIdSchema } from "../utils/query.js";

export const ALLOWED_CUSTOM_EVENTS = [
  "article_read",
  "article_like",
  "article_share",
  "article_save",
  "comment_submit",
  "search_submit",
  "contact_submit",
  "cta_click",
  "ad_click",
  "signup_complete",
];

const utmSchema = z
  .object({
    source: z.string().trim().max(100).optional().default(""),
    medium: z.string().trim().max(100).optional().default(""),
    campaign: z.string().trim().max(120).optional().default(""),
    term: z.string().trim().max(120).optional().default(""),
    content: z.string().trim().max(120).optional().default(""),
  })
  .optional()
  .default({});

const singleAnalyticsEventSchema = z
  .object({
    eventId: z.string().trim().min(8).max(128),
    sessionId: z.string().trim().min(8).max(128),
    visitorId: z.string().trim().min(8).max(128),
    isReturning: z.boolean().optional().default(false),
    type: z.enum(["page_view", "page_leave", "custom_event"]),
    path: z.string().trim().min(1).max(300),
    referrerPath: z.string().trim().max(300).optional().default(""),
    referrer: z.string().trim().max(500).optional().default(""),
    pageTitle: z.string().trim().max(200).optional().default(""),
    eventName: z.enum(ALLOWED_CUSTOM_EVENTS).or(z.literal("")).optional().default(""),
    durationMs: z.coerce.number().min(0).max(1_800_000).optional().default(0),
    scrollDepth: z.coerce.number().min(0).max(100).optional().default(0),
    articleId: objectIdSchema.optional().nullable(),
    utm: utmSchema,
    metadata: z
      .record(z.union([z.string().max(120), z.number().finite(), z.boolean()]))
      .optional()
      .default({}),
    occurredAt: z.coerce.date().optional(),
  })
  .superRefine((event, ctx) => {
    if (event.type === "custom_event" && !event.eventName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["eventName"],
        message: "eventName is required for custom_event tracking.",
      });
    }
  });

export const collectAnalyticsSchema = {
  body: z.union([
    z.object({
      events: z.array(singleAnalyticsEventSchema).min(1).max(20),
    }),
    singleAnalyticsEventSchema,
  ]),
};

export const analyticsQuerySchema = {
  query: z.object({
    preset: z.enum(["7d", "30d", "90d", "365d"]).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    granularity: z.enum(["day", "week", "month"]).optional().default("day"),
    limit: z.coerce.number().int().min(1).max(50).optional().default(10),
  }),
};
