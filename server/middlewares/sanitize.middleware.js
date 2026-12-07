const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export const sanitizeObject = (input) => {
  if (Array.isArray(input)) {
    return input.map(sanitizeObject);
  }

  if (!isPlainObject(input)) {
    return input;
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(input)) {
    if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor") {
      continue;
    }
    sanitized[key] = sanitizeObject(value);
  }
  return sanitized;
};

export const mongoSanitizeMiddleware = (req, _res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeObject(req.query);
  }
  if (req.params && typeof req.params === "object") {
    req.params = sanitizeObject(req.params);
  }
  next();
};
