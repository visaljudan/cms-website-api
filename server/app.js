import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { getEnv } from "./config/env.js";
import { globalErrorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import { generalLimiter } from "./middlewares/rateLimit.middleware.js";
import { requestContextMiddleware } from "./middlewares/requestContext.middleware.js";
import { mongoSanitizeMiddleware } from "./middlewares/sanitize.middleware.js";
import { sendSuccess } from "./utils/response.js";

import adRouter from "./routes/ad.route.js";
import adPlacementRouter from "./routes/adPlacement.route.js";
import adTrackingRouter from "./routes/adTracking.route.js";
import advertiserRouter from "./routes/advertiser.route.js";
import analyticsRouter from "./routes/analytics.route.js";
import articleRouter from "./routes/article.route.js";
import articleTrackingRouter from "./routes/articleTracking.route.js";
import authRouter from "./routes/auth.route.js";
import categoryRouter from "./routes/category.route.js";
import commentRouter from "./routes/comment.route.js";
import contactRouter from "./routes/contact.route.js";
import likeCommentRouter from "./routes/likeComment.route.js";
import mediaRouter from "./routes/media.route.js";
import roleRouter from "./routes/role.route.js";
import saveRouter from "./routes/save.route.js";
import userRouter from "./routes/user.route.js";
import swaggerRouter from "./utils/swagger.js";

export const createApp = () => {
  const env = getEnv();
  const app = express();

  app.set("trust proxy", 1);

  // Security headers & request tracing
  app.use(helmet());
  app.use(requestContextMiddleware);

  // Strict env-driven CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes("*") || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    })
  );

  // Parsing & sanitization
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(mongoSanitizeMiddleware);

  // View engine
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  app.set("view engine", "ejs");
  app.set("views", path.join(__dirname, "views"));

  app.get("/", (_req, res) => {
    res.render("homepage", { message: "Welcome to CMS Website Management API" });
  });

  app.get("/health", (_req, res) => {
    sendSuccess(res, 200, "Service is healthy", {
      status: "ok",
      uptime: process.uptime(),
    });
  });

  app.get("/socket-io", (_req, res) => {
    sendSuccess(res, 200, "Socket.IO Server is running");
  });

  // Swagger docs
  app.use("/", swaggerRouter);

  // Apply general rate limiter to /api
  app.use("/api", generalLimiter);

  // Mount v1 API routes (tracking routers mounted BEFORE /:id routers to prevent shadowing)
  app.use("/api/v1/roles", roleRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", userRouter);
  app.use("/api/v1/categories", categoryRouter);
  app.use("/api/v1/articles", articleTrackingRouter);
  app.use("/api/v1/articles", articleRouter);
  app.use("/api/v1/comments", commentRouter);
  app.use("/api/v1/advertisers", advertiserRouter);
  app.use("/api/v1/ads", adTrackingRouter);
  app.use("/api/v1/ads", adRouter);
  app.use("/api/v1/saves", saveRouter);
  app.use("/api/v1/ad-placements", adPlacementRouter);
  app.use("/api/v1/like-comments", likeCommentRouter);
  app.use("/api/v1/contacts", contactRouter);
  app.use("/api/v1/analytics", analyticsRouter);
  app.use("/api/v1/media", mediaRouter);

  // 404 & global error handler
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
};
