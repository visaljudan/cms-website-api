import express from "express";
import {
  createComment,
  deleteComment,
  getComment,
  getComments,
  updateComment,
} from "../controllers/comment.controller.js";
import {
  auth,
  authorizeComment,
  authorizeRoleAction,
} from "../utils/verify.js";

const commentRouter = express.Router();

commentRouter.post(
  "/",
  authorizeRoleAction("comments", "create"),
  createComment
);
commentRouter.get("/", getComments);
commentRouter.get("/:id", getComment);
commentRouter.patch("/:id", authorizeComment, updateComment);
commentRouter.delete("/:id", authorizeComment, deleteComment);

export default commentRouter;
