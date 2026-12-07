import { getIO } from "../core/socket.js";

const emitToRoom = (room, event, data) => {
  const io = getIO();
  if (!io) return;
  io.to(room).emit(event, data);
};

// Admin-only events (never leak to public/unauthenticated sockets)
export const emitRoleEvent = (event, data) => {
  emitToRoom("role:admin", event, data);
};

export const emitUserEvent = (event, data, targetUserId = null) => {
  emitToRoom("role:admin", event, data);
  if (targetUserId) {
    emitToRoom(`user:${targetUserId}`, event, data);
  }
};

export const emitContactEvent = (event, data) => {
  emitToRoom("role:admin", event, data);
};

export const emitAdvertiserEvent = (event, data) => {
  emitToRoom("role:admin", event, data);
};

export const emitAdPlacementEvent = (event, data) => {
  emitToRoom("role:admin", event, data);
};

// Private user-scoped events (bookmarks)
export const emitSaveEvent = (event, data, userId) => {
  if (!userId) return;
  emitToRoom(`user:${userId}`, event, data);
};

// Public + admin events (caller MUST pass sanitized public DTO for public room)
export const emitCategoryEvent = (event, data, isPublic = true) => {
  if (isPublic) {
    emitToRoom("public", event, data);
  } else {
    emitToRoom("role:admin", event, data);
  }
};

export const emitArticleEvent = (event, data, isPublic = true) => {
  if (isPublic) {
    emitToRoom("public", event, data);
  } else {
    emitToRoom("role:admin", event, data);
    emitToRoom("role:editor", event, data);
  }
};

export const emitCommentEvent = (event, data) => {
  emitToRoom("public", event, data);
};

export const emitLikeCommentEvent = (event, data, userId = null) => {
  if (userId) {
    emitToRoom(`user:${userId}`, event, data);
  }
};

// Backward-compatible alias for legacy typo
export const emitLinkCommentEvent = emitLikeCommentEvent;

export const emitAdEvent = (event, adminData, publicData = null) => {
  emitToRoom("role:admin", event, adminData);
  if (publicData !== null) {
    emitToRoom("public", event, publicData);
  }
};
