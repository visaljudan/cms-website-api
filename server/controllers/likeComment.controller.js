import {
  likeCommentRecord,
  listLikedComments,
  unlikeCommentRecord,
} from "../services/likeComment.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const likeComment = asyncHandler(async (req, res) => {
  const like = await likeCommentRecord(req.body.commentId, req.user._id);
  return sendSuccess(res, 201, "Comment liked successfully.", like);
});

export const unlikeComment = asyncHandler(async (req, res) => {
  const commentId = req.params.commentId || req.body.commentId;
  await unlikeCommentRecord(commentId, req.user._id);
  return sendSuccess(res, 200, "Comment unliked successfully.");
});

export const getLikedComments = asyncHandler(async (req, res) => {
  const result = await listLikedComments(req.query, req.user._id);
  return sendSuccess(res, 200, "Liked comments fetched successfully", result);
});
