import { BadRequestError } from "../core/errors.js";

export const validateRequest =
  (schemas = {}) =>
  (req, _res, next) => {
    try {
      const errors = [];

      for (const target of ["params", "query", "body"]) {
        const schema = schemas[target];
        if (!schema) continue;

        const parsed = schema.safeParse(req[target]);
        if (!parsed.success) {
          for (const issue of parsed.error.issues) {
            errors.push({
              location: target,
              path: issue.path.join("."),
              message: issue.message,
            });
          }
        } else {
          req[target] = parsed.data;
        }
      }

      if (errors.length > 0) {
        return next(
          new BadRequestError(
            errors[0]?.message || "Request validation failed.",
            "VALIDATION_ERROR",
            errors
          )
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
