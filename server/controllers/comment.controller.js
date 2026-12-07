import {
  createCommentRecord,
  deleteCommentRecord,
  getCommentById,
  listComments,
  updateCommentRecord,
} from "../services/comment.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const createComment = asyncHandler(async (req, res) => {
  const comment = await createCommentRecord(req.body, req.user._id);
  return sendSuccess(res, 201, "Comment created successfully.", comment);
});

export const getComments = asyncHandler(async (req, res) => {
  const result = await listComments(req.query);
  return sendSuccess(res, 200, "Comments fetched successfully", result);
});

export const getComment = asyncHandler(async (req, res) => {
  const comment = await getCommentById(req.params.id);
  return sendSuccess(res, 200, "Comment fetched successfully.", comment);
});

export const updateComment = asyncHandler(async (req, res) => {
  const comment = await updateCommentRecord(req.targetComment, req.body);
  return sendSuccess(res, 200, "Comment updated successfully", comment);
});

export const deleteComment = asyncHandler(async (req, res) => {
  await deleteCommentRecord(req.targetComment);
  return sendSuccess(res, 200, "Comment deleted successfully");
});
