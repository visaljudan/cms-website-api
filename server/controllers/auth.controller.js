import { getEnv } from "../config/env.js";
import * as authService from "../services/auth.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

const REFRESH_COOKIE_NAME = "refreshToken";

const setRefreshCookie = (res, refreshToken, expiresAt) => {
  const env = getEnv();
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? "strict" : "lax",
    expires: expiresAt,
    path: "/api/v1/auth",
  });
};

const clearRefreshCookie = (res) => {
  const env = getEnv();
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? "strict" : "lax",
    path: "/api/v1/auth",
  });
};

const getRequestMeta = (req) => ({
  ipAddress: req.ip || "unknown",
  userAgent: req.headers["user-agent"] || "unknown",
});

export const signup = asyncHandler(async (req, res) => {
  const result = await authService.signupUser(req.body, getRequestMeta(req));
  setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

  return sendSuccess(res, 201, "User created successfully", {
    user: result.user,
    token: result.token,
    refreshToken: result.refreshToken,
  });
});

export const signin = asyncHandler(async (req, res) => {
  const result = await authService.signinUser(req.body, getRequestMeta(req));
  setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

  return sendSuccess(res, 200, "User signed in successfully", {
    user: result.user,
    token: result.token,
    refreshToken: result.refreshToken,
  });
});

export const google = asyncHandler(async (req, res) => {
  const result = await authService.googleAuthUser(req.body, getRequestMeta(req));
  setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

  const statusCode = result.isNewUser ? 201 : 200;
  const message = result.isNewUser ? "User signed up successfully" : "User signed in successfully";

  return sendSuccess(res, statusCode, message, {
    user: result.user,
    token: result.token,
    refreshToken: result.refreshToken,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await authService.rotateRefreshToken(rawToken, getRequestMeta(req));
  setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

  return sendSuccess(res, 200, "Token refreshed successfully", {
    user: result.user,
    token: result.token,
    refreshToken: result.refreshToken,
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.revokeRefreshToken(rawToken);
  clearRefreshCookie(res);
  return sendSuccess(res, 200, "Logged out successfully");
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.revokeAllUserTokens(req.user._id);
  clearRefreshCookie(res);
  return sendSuccess(res, 200, "All sessions revoked successfully");
});
