import crypto from "node:crypto";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import { getEnv } from "../config/env.js";

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const swaggerOptions = {
  swaggerDefinition: {
    openapi: "3.0.0",
    info: {
      title: "CMS Website Management API",
      version: "1.1.0",
      description: "Hardened RESTful API for Editorial CMS, Advertising, and User Management",
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: [path.resolve(__dirname, "../swaggers/*.js")],
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);

const timingSafeEqualString = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const swaggerAuthGuard = (req, res, next) => {
  const env = getEnv();
  if (!env.isProduction) {
    return next();
  }

  // Fail-closed in production when Swagger credentials are not configured
  if (!env.swaggerUser || !env.swaggerPass) {
    return res.status(404).json({
      success: false,
      statusCode: 404,
      message: "Documentation is disabled in production.",
      error: null,
    });
  }

  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) {
    res.setHeader("WWW-Authenticate", 'Basic realm="Swagger Docs"');
    return res.status(401).json({
      success: false,
      statusCode: 401,
      message: "Authentication required for API documentation.",
      error: null,
    });
  }

  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  const user = separator >= 0 ? decoded.slice(0, separator) : "";
  const pass = separator >= 0 ? decoded.slice(separator + 1) : "";

  if (
    !timingSafeEqualString(user, env.swaggerUser) ||
    !timingSafeEqualString(pass, env.swaggerPass)
  ) {
    res.setHeader("WWW-Authenticate", 'Basic realm="Swagger Docs"');
    return res.status(401).json({
      success: false,
      statusCode: 401,
      message: "Invalid documentation credentials.",
      error: null,
    });
  }

  return next();
};

router.use(
  "/api-documents",
  swaggerAuthGuard,
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocs, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  })
);

export default router;
