import rateLimit from "express-rate-limit";

const createLimiter = ({ windowMs, max, message, skip }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      if (process.env.NODE_ENV === "test" && process.env.ENABLE_TEST_RATE_LIMIT !== "true") {
        return true;
      }
      return typeof skip === "function" ? skip(req) : false;
    },
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        statusCode: 429,
        code: "TOO_MANY_REQUESTS",
        message,
        error: null,
      });
    },
  });

export const generalLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: "Too many requests from this IP, please try again later.",
  skip: (req) => req.path === "/v1/analytics/collect",
});

export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many authentication attempts, please try again later.",
});

export const contactLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Too many contact submissions, please try again later.",
});

export const trackingLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many tracking events, please slow down.",
});

export const analyticsLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: "Too many analytics events, please slow down.",
});

export const uploadLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: "Too many media upload requests, please try again later.",
});
