import { AppError } from "../core/errors.js";
import Logger from "../utils/logger.js";
import { sendError } from "../utils/response.js";

export const notFoundHandler = (req, res) => {
  return sendError(
    res,
    404,
    `Route not found: ${req.method} ${req.originalUrl}`,
    null,
    "ROUTE_NOT_FOUND"
  );
};

export const globalErrorHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      Logger.error(err.message, { code: err.code, stack: err.stack });
    } else {
      Logger.warn(err.message, { code: err.code, statusCode: err.statusCode });
    }
    return sendError(res, err.statusCode, err.message, err.details, err.code);
  }

  // Invalid JSON body syntax error from express.json()
  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    return sendError(res, 400, "Invalid JSON payload.", null, "INVALID_JSON");
  }

  // Payload too large
  if (err?.type === "entity.too.large") {
    return sendError(res, 413, "Request payload is too large.", null, "PAYLOAD_TOO_LARGE");
  }

  // Mongoose CastError (invalid ObjectId / number cast)
  if (err?.name === "CastError") {
    return sendError(
      res,
      400,
      `Invalid value for field '${err.path}'.`,
      null,
      "INVALID_FIELD_VALUE"
    );
  }

  // Mongoose ValidationError
  if (err?.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return sendError(res, 400, "Validation failed.", details, "VALIDATION_ERROR");
  }

  // MongoDB duplicate key error
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = fields.length > 0 ? fields.join(", ") : "resource";
    return sendError(res, 409, `Duplicate value for ${fieldLabel}.`, null, "DUPLICATE_KEY");
  }

  Logger.error("Unhandled server error", {
    message: err?.message,
    stack: err?.stack,
    method: req.method,
    path: req.originalUrl,
  });

  return sendError(res, 500, "An unexpected error occurred.", null, "INTERNAL_SERVER_ERROR");
};
