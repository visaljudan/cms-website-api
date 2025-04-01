import { io } from "../index.js";

export const emitRoleEvent = (event, data) => {
  io.emit(event, data);
};

export const emitSubscriptionPlan = (event, data) => {
  io.emit(event, data);
};

export const emitUserEvent = (event, data) => {
  io.emit(event, data);
};

export const emitUserSubscriptionPlan = (event, data) => {
  io.emit(event, data);
};

export const emitCategoryEvent = (event, data) => {
  io.emit(event, data);
};

export const emitArticleEvent = (event, data) => {
  io.emit(event, data);
};

export const emitCommentEvent = (event, data) => {
  io.emit(event, data);
};

export const emitSaveEvent = (event, data) => {
  io.emit(event, data);
};

export const emitAdvertiserEvent = (event, data) => {
  io.emit(event, data);
};

export const emitAdEvent = (event, data) => {
  io.emit(event, data);
};

export const emitAdPlacementEvent = (event, data) => {
  io.emit(event, data);
};

export const emitLinkCommentEvent = (event, data) => {
  io.emit(event, data);
};

export const emitContactEvent = (event, data) => {
  io.emit(event, data);
};
