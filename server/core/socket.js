import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { getEnv } from "../config/env.js";
import User from "../models/user.model.js";
import Logger from "../utils/logger.js";
import { isValidObjectId } from "../utils/query.js";

let ioInstance = null;

export const getIO = () => ioInstance;

export const initSocket = (httpServer) => {
  const env = getEnv();

  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins.includes("*") ? true : env.corsOrigins,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (typeof socket.handshake.headers?.authorization === "string" &&
        socket.handshake.headers.authorization.startsWith("Bearer ")
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null);

      if (!rawToken || rawToken === "undefined" || rawToken === "null") {
        socket.data.user = null;
        socket.data.role = null;
        return next();
      }

      const decoded = jwt.verify(rawToken, env.jwtSecret);
      const userId = decoded?.user || decoded?.sub;
      if (!userId || !isValidObjectId(String(userId))) {
        return next(new Error("Invalid authentication token"));
      }

      const user = await User.findById(userId).populate("roleId", "slug status").lean();
      if (!user || user.status !== "active" || user.roleId?.status !== "active") {
        return next(new Error("Account or role is not active"));
      }

      socket.data.user = {
        _id: user._id.toString(),
        username: user.username,
        roleSlug: user.roleId.slug,
      };
      return next();
    } catch {
      return next(new Error("Authentication failed"));
    }
  });

  ioInstance.on("connection", (socket) => {
    socket.join("public");

    if (socket.data.user) {
      socket.join(`user:${socket.data.user._id}`);
      if (socket.data.user.roleSlug) {
        socket.join(`role:${socket.data.user.roleSlug}`);
      }
      Logger.debug("Authenticated socket connected", {
        socketId: socket.id,
        userId: socket.data.user._id,
        role: socket.data.user.roleSlug,
      });
    } else {
      Logger.debug("Public socket connected", { socketId: socket.id });
    }

    socket.on("disconnect", () => {
      Logger.debug("Socket disconnected", { socketId: socket.id });
    });
  });

  return ioInstance;
};

export const closeSocket = async () => {
  if (ioInstance) {
    await new Promise((resolve) => ioInstance.close(() => resolve()));
    ioInstance = null;
  }
};
