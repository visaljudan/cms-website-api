import { AsyncLocalStorage } from "node:async_hooks";
import winston from "winston";

export const requestContextStorage = new AsyncLocalStorage();

export const getRequestContext = () => requestContextStorage.getStore() || {};

const contextFormat = winston.format((info) => {
  const ctx = getRequestContext();
  if (ctx.requestId) {
    info.requestId = ctx.requestId;
  }
  if (ctx.actorId) {
    info.actorId = ctx.actorId;
  }
  return info;
});

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

const Logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (isProd ? "info" : "debug"),
  silent: isTest,
  format: winston.format.combine(
    winston.format.timestamp(),
    contextFormat(),
    winston.format.errors({ stack: true }),
    isProd
      ? winston.format.json()
      : winston.format.combine(
          winston.format.colorize(),
          winston.format.printf(({ timestamp, level, message, requestId, actorId, ...meta }) => {
            const ctxPart = [
              requestId ? `req=${requestId}` : null,
              actorId ? `actor=${actorId}` : null,
            ]
              .filter(Boolean)
              .join(" ");
            const metaKeys = Object.keys(meta);
            const metaStr = metaKeys.length > 0 ? ` ${JSON.stringify(meta)}` : "";
            return `${timestamp} [${level}]${ctxPart ? ` (${ctxPart})` : ""}: ${message}${metaStr}`;
          })
        )
  ),
  transports: [new winston.transports.Console()],
});

export default Logger;
