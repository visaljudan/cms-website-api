import { ConflictError, NotFoundError } from "../core/errors.js";
import { toCommentDto, toLikeCommentDto } from "../mappers/editorial.mapper.js";
import Comment from "../models/comment.model.js";
import LikeComment from "../models/likeComment.model.js";
import { buildPagination, buildSort } from "../utils/query.js";
import { emitCommentEvent, emitLikeCommentEvent } from "../utils/socketioFunctions.js";

const ALLOWED_SORT_FIELDS = ["createdAt"];

const populateCommentForEvent = async (commentId) => {
  const comment = await Comment.findById(commentId)
    .populate("userId", "name username avatar")
    .populate("articleId", "articleId title")
    .populate("parentId", "articleId userId content")
    .lean();
  return toCommentDto(comment);
};

export const likeCommentRecord = async (commentId, userId) => {
  const commentExists = await Comment.exists({ _id: commentId });
  if (!commentExists) {
    throw new NotFoundError("Comment not found.", "COMMENT_NOT_FOUND");
  }

  let newLike;
  try {
    newLike = await LikeComment.create({ commentId, userId });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ConflictError("You have already liked this comment.", "COMMENT_ALREADY_LIKED");
    }
    throw error;
  }

  await Comment.findByIdAndUpdate(commentId, { $inc: { likes: 1 } });

  const [populatedComment, populatedLike] = await Promise.all([
    populateCommentForEvent(commentId),
    LikeComment.findById(newLike._id)
      .populate("commentId", "articleId userId content parentId likes createdAt")
      .populate("userId", "name username avatar")
      .lean(),
  ]);

  const likeDto = toLikeCommentDto(populatedLike);
  emitCommentEvent("commentUpdated", populatedComment);
  emitLikeCommentEvent("commentLiked", likeDto, userId.toString());

  return likeDto;
};

export const unlikeCommentRecord = async (commentId, userId) => {
  const deletedLike = await LikeComment.findOneAndDelete({ commentId, userId });
  if (!deletedLike) {
    throw new NotFoundError("You have not liked this comment.", "LIKE_NOT_FOUND");
  }

  // Atomic decrement guarded against negative likes
  await Comment.findOneAndUpdate({ _id: commentId, likes: { $gt: 0 } }, { $inc: { likes: -1 } });

  const populatedComment = await populateCommentForEvent(commentId);
  if (populatedComment) {
    emitCommentEvent("commentUpdated", populatedComment);
  }
  emitLikeCommentEvent("commentUnliked", commentId.toString(), userId.toString());
};

export const listLikedComments = async ({ page, limit, sort, order, commentId }, userId) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = { userId };

  if (commentId) {
    filter.commentId = commentId;
  }

  const [likedComments, total] = await Promise.all([
    LikeComment.find(filter)
      .populate("commentId", "articleId userId content parentId likes createdAt")
      .populate("userId", "name username avatar")
      .sort(sortObj)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    LikeComment.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: likedComments.map(toLikeCommentDto),
  };
};
