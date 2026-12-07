import crypto from "node:crypto";
import Logger, { requestContextStorage } from "../utils/logger.js";

export const requestContextMiddleware = (req, res, next) => {
  const incomingId = req.headers["x-request-id"];
  const requestId =
    typeof incomingId === "string" && incomingId.trim().length > 0
      ? incomingId.trim().slice(0, 64)
      : crypto.randomUUID();

  res.setHeader("X-Request-Id", requestId);

  const context = { requestId, actorId: null };
  const startTime = Date.now();

  requestContextStorage.run(context, () => {
    res.on("finish", () => {
      const durationMs = Date.now() - startTime;
      Logger.http("HTTP request completed", {
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs,
        ip: req.ip,
      });
    });

    next();
  });
};
