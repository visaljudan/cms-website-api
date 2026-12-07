import express from "express";
import {
  createComment,
  deleteComment,
  getComment,
  getComments,
  updateComment,
} from "../controllers/comment.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  commentIdParamSchema,
  createCommentSchema,
  getCommentsSchema,
  updateCommentSchema,
} from "../schemas/engagement.schema.js";
import { authorizeComment, authorizeRoleAction } from "../utils/verify.js";

const commentRouter = express.Router();

commentRouter.post(
  "/",
  ...authorizeRoleAction("comments", "create"),
  validateRequest(createCommentSchema),
  createComment
);
commentRouter.get("/", validateRequest(getCommentsSchema), getComments);
commentRouter.get("/:id", validateRequest(commentIdParamSchema), getComment);
commentRouter.patch(
  "/:id",
  ...authorizeComment,
  validateRequest(updateCommentSchema),
  updateComment
);
commentRouter.delete(
  "/:id",
  ...authorizeComment,
  validateRequest(commentIdParamSchema),
  deleteComment
);

export default commentRouter;
