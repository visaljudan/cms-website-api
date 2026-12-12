import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    LOG_LEVEL: z.enum(["error", "warn", "info", "http", "debug"]).default("info"),
    MONGO: z.string().min(1, "MONGO connection string is required").optional(),
    JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
    JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    CORS_ORIGINS: z.string().default("http://localhost:5173"),
    FIREBASE_PROJECT_ID: z.string().optional().default(""),
    SWAGGER_USER: z.string().optional().default(""),
    SWAGGER_PASS: z.string().optional().default(""),
    ANALYTICS_RETENTION_DAYS: z.coerce.number().int().min(7).max(365).default(90),
    ANALYTICS_IP_SALT: z.string().optional().default(""),
    IMAGEKIT_PUBLIC_KEY: z.string().optional().default(""),
    IMAGEKIT_PRIVATE_KEY: z.string().optional().default(""),
    IMAGEKIT_URL_ENDPOINT: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "test" && !data.MONGO) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MONGO"],
        message: "MONGO connection string is required outside test environment",
      });
    }
    if (data.NODE_ENV === "production") {
      if (data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_SECRET"],
          message: "JWT_SECRET must be at least 32 characters in production",
        });
      }
      if (
        data.CORS_ORIGINS.split(",")
          .map((o) => o.trim())
          .includes("*")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["CORS_ORIGINS"],
          message: 'CORS_ORIGINS cannot contain "*" in production',
        });
      }
    }
  });

export const loadEnv = (source = process.env) => {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;
  const corsOrigins = data.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === "production",
    isTest: data.NODE_ENV === "test",
    port: data.PORT,
    logLevel: data.LOG_LEVEL,
    mongoUri: data.MONGO || "",
    jwtSecret: data.JWT_SECRET,
    jwtAccessExpiresIn: data.JWT_ACCESS_EXPIRES_IN,
    jwtRefreshExpiresDays: data.JWT_REFRESH_EXPIRES_DAYS,
    corsOrigins,
    firebaseProjectId: data.FIREBASE_PROJECT_ID,
    swaggerUser: data.SWAGGER_USER,
    swaggerPass: data.SWAGGER_PASS,
    analyticsRetentionDays: data.ANALYTICS_RETENTION_DAYS,
    analyticsIpSalt: data.ANALYTICS_IP_SALT,
    imageKitPublicKey: data.IMAGEKIT_PUBLIC_KEY.trim(),
    imageKitPrivateKey: data.IMAGEKIT_PRIVATE_KEY.trim(),
    imageKitUrlEndpoint: data.IMAGEKIT_URL_ENDPOINT.trim().replace(/\/+$/, ""),
  };
};

let cachedEnv = null;

export const getEnv = () => {
  if (!cachedEnv) {
    cachedEnv = loadEnv(process.env);
  }
  return cachedEnv;
};

export const resetEnvCache = () => {
  cachedEnv = null;
};
