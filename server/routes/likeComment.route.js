import express from "express";
import {
  getLikedComments,
  likeComment,
  unlikeComment,
} from "../controllers/likeComment.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  getLikedCommentsSchema,
  likeCommentBodySchema,
  unlikeCommentParamSchema,
} from "../schemas/engagement.schema.js";
import { requireAuth } from "../utils/verify.js";

const likeCommentRouter = express.Router();

likeCommentRouter.post("/", requireAuth, validateRequest(likeCommentBodySchema), likeComment);
// Canonical RESTful DELETE /:commentId + backward-compatible DELETE / with body
likeCommentRouter.delete(
  "/:commentId",
  requireAuth,
  validateRequest(unlikeCommentParamSchema),
  unlikeComment
);
likeCommentRouter.delete("/", requireAuth, validateRequest(likeCommentBodySchema), unlikeComment);
likeCommentRouter.get("/", requireAuth, validateRequest(getLikedCommentsSchema), getLikedComments);

export default likeCommentRouter;
