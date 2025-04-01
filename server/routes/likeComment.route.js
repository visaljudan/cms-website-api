import express from "express";
import { auth } from "../utils/verify.js";
import {
  getLikedComments,
  likeComment,
  unlikeComment,
} from "../controllers/likeComment.controller.js";

const likeCommentRouter = express.Router();

likeCommentRouter.post("/", auth, likeComment);
likeCommentRouter.delete("/", auth, unlikeComment);
likeCommentRouter.get("/", auth, getLikedComments);

export default likeCommentRouter;
