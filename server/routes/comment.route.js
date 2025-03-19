import express from "express";
import {
  createComment,
  deleteComment,
  getComment,
  getComments,
  updateComment,
} from "../controllers/comment.controller.js";
import { auth } from "../utils/verify.js";

const commentRouter = express.Router();

commentRouter.get("/", getComments);
commentRouter.get("/:id", getComment);
commentRouter.post("/", auth, createComment);
commentRouter.patch("/:id", auth, updateComment);
commentRouter.delete("/:id", auth, deleteComment);  

export default commentRouter;
