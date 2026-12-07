import express from "express";
import {
  google,
  logout,
  logoutAll,
  refresh,
  signin,
  signup,
} from "../controllers/auth.controller.js";
import { authLimiter } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  googleAuthSchema,
  refreshTokenSchema,
  signinSchema,
  signupSchema,
} from "../schemas/auth.schema.js";
import { requireAuth } from "../utils/verify.js";

const authRouter = express.Router();

authRouter.post("/signup", authLimiter, validateRequest(signupSchema), signup);
authRouter.post("/signin", authLimiter, validateRequest(signinSchema), signin);
authRouter.post("/google", authLimiter, validateRequest(googleAuthSchema), google);
authRouter.post("/refresh", authLimiter, validateRequest(refreshTokenSchema), refresh);
authRouter.post("/logout", validateRequest(refreshTokenSchema), logout);
authRouter.post("/logout-all", requireAuth, logoutAll);

export default authRouter;
