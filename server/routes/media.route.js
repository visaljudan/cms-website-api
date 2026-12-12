import express from "express";
import { deleteMedia, getMediaUploadAuth, registerMedia } from "../controllers/media.controller.js";
import { uploadLimiter } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  mediaAuthQuerySchema,
  mediaFileIdParamSchema,
  registerMediaSchema,
} from "../schemas/media.schema.js";
import { requireAuth } from "../utils/verify.js";

const mediaRouter = express.Router();

mediaRouter.get(
  "/auth",
  uploadLimiter,
  requireAuth,
  validateRequest(mediaAuthQuerySchema),
  getMediaUploadAuth
);

mediaRouter.post(
  "/register",
  uploadLimiter,
  requireAuth,
  validateRequest(registerMediaSchema),
  registerMedia
);

mediaRouter.delete(
  "/:fileId",
  uploadLimiter,
  requireAuth,
  validateRequest(mediaFileIdParamSchema),
  deleteMedia
);

export default mediaRouter;
