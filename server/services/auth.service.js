import bcryptjs from "bcryptjs";
import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../core/errors.js";
import { toUserDto } from "../mappers/user.mapper.js";
import RefreshToken from "../models/refreshToken.model.js";
import Role from "../models/role.model.js";
import User from "../models/user.model.js";
import { emitUserEvent } from "../utils/socketioFunctions.js";

const DEFAULT_AVATAR =
  "https://static.vecteezy.com/system/resources/previews/037/135/884/non_2x/active-user-verified-user-modern-icon-illustration-free-png.png";

const FIREBASE_JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);

let cachedJwks = null;
const getFirebaseJwks = () => {
  if (!cachedJwks) {
    cachedJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);
  }
  return cachedJwks;
};

const defaultVerifyGoogleToken = async (idToken) => {
  const env = getEnv();
  if (!env.firebaseProjectId) {
    throw new UnauthorizedError(
      "Google/Firebase authentication is not configured on the server.",
      "GOOGLE_AUTH_NOT_CONFIGURED"
    );
  }

  try {
    const { payload } = await jwtVerify(idToken, getFirebaseJwks(), {
      issuer: `https://securetoken.google.com/${env.firebaseProjectId}`,
      audience: env.firebaseProjectId,
    });

    if (!payload.email || payload.email_verified !== true) {
      throw new UnauthorizedError("Google account email is not verified.", "EMAIL_NOT_VERIFIED");
    }

    return {
      email: String(payload.email).trim().toLowerCase(),
      name: String(payload.name || payload.email.split("@")[0]).trim(),
      avatar:
        typeof payload.picture === "string" && payload.picture ? payload.picture : DEFAULT_AVATAR,
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError(
      "Invalid or expired Google/Firebase ID token.",
      "INVALID_GOOGLE_TOKEN"
    );
  }
};

let googleTokenVerifier = defaultVerifyGoogleToken;

export const setGoogleTokenVerifier = (fn) => {
  googleTokenVerifier = fn || defaultVerifyGoogleToken;
};

export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const signAccessToken = (userId) => {
  const env = getEnv();
  return jwt.sign({ user: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
};

const issueRefreshToken = async ({
  userId,
  familyId = null,
  ipAddress = "unknown",
  userAgent = "unknown",
}) => {
  const env = getEnv();
  const rawToken = crypto.randomBytes(48).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + env.jwtRefreshExpiresDays * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId,
    tokenHash,
    familyId: familyId || crypto.randomUUID(),
    expiresAt,
    ipAddress,
    userAgent,
  });

  return { rawToken, tokenHash, expiresAt };
};

const generateUniqueUsername = async (seed) => {
  const base =
    String(seed || "user")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]+/g, "")
      .slice(0, 20) || "user";

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = crypto.randomInt(1000, 99999);
    const candidate = `${base}${suffix}`;
    const exists = await User.exists({ username: candidate });
    if (!exists) return candidate;
  }

  return `${base}${crypto.randomBytes(4).toString("hex")}`;
};

export const signupUser = async ({ name, username, email, password, avatar }, meta = {}) => {
  const [existingUsername, existingEmail] = await Promise.all([
    User.exists({ username }),
    User.exists({ email }),
  ]);

  if (existingUsername) {
    throw new ConflictError("Username already exists.", "USERNAME_EXISTS");
  }
  if (existingEmail) {
    throw new ConflictError("Email already exists.", "EMAIL_EXISTS");
  }

  const defaultRole = await Role.findOne({ slug: "user", status: "active" }).lean();
  if (!defaultRole) {
    throw new NotFoundError("Default user role not found.", "DEFAULT_ROLE_NOT_FOUND");
  }

  const hashedPassword = await bcryptjs.hash(password, 10);

  const newUser = await User.create({
    name,
    username,
    email,
    password: hashedPassword,
    avatar: avatar || DEFAULT_AVATAR,
    roleId: defaultRole._id,
    status: "active",
  });

  const populatedUser = await User.findById(newUser._id)
    .populate("roleId", "name slug permissions status")
    .lean();

  const userDto = toUserDto(populatedUser);
  const token = signAccessToken(newUser._id);
  const { rawToken: refreshToken, expiresAt } = await issueRefreshToken({
    userId: newUser._id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  emitUserEvent("userCreated", userDto);

  return { user: userDto, token, refreshToken, refreshTokenExpiresAt: expiresAt };
};

export const signinUser = async ({ usernameOrEmail, password }, meta = {}) => {
  const identifier = usernameOrEmail.trim().toLowerCase();
  const filter = identifier.includes("@") ? { email: identifier } : { username: identifier };

  const user = await User.findOne(filter)
    .select("+password")
    .populate("roleId", "name slug permissions status")
    .lean();

  if (!user) {
    throw new UnauthorizedError("Invalid credentials.", "INVALID_CREDENTIALS");
  }

  const isMatch = await bcryptjs.compare(password, user.password);
  if (!isMatch) {
    throw new UnauthorizedError("Invalid credentials.", "INVALID_CREDENTIALS");
  }

  if (user.status !== "active") {
    throw new ForbiddenError(
      `Account is ${user.status}. Please contact support.`,
      "ACCOUNT_NOT_ACTIVE"
    );
  }

  if (!user.roleId || user.roleId.status !== "active") {
    throw new ForbiddenError("Assigned role is inactive.", "ROLE_INACTIVE");
  }

  const userDto = toUserDto(user);
  const token = signAccessToken(user._id);
  const { rawToken: refreshToken, expiresAt } = await issueRefreshToken({
    userId: user._id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  emitUserEvent("userSignedIn", { _id: userDto._id, username: userDto.username });

  return { user: userDto, token, refreshToken, refreshTokenExpiresAt: expiresAt };
};

export const googleAuthUser = async ({ idToken }, meta = {}) => {
  const profile = await googleTokenVerifier(idToken);

  let user = await User.findOne({ email: profile.email })
    .populate("roleId", "name slug permissions status")
    .lean();

  let isNewUser = false;

  if (user) {
    if (user.status !== "active") {
      throw new ForbiddenError(
        `Account is ${user.status}. Please contact support.`,
        "ACCOUNT_NOT_ACTIVE"
      );
    }
    if (!user.roleId || user.roleId.status !== "active") {
      throw new ForbiddenError("Assigned role is inactive.", "ROLE_INACTIVE");
    }
  } else {
    const defaultRole = await Role.findOne({ slug: "user", status: "active" }).lean();
    if (!defaultRole) {
      throw new NotFoundError("Default user role not found.", "DEFAULT_ROLE_NOT_FOUND");
    }

    const randomPassword = crypto.randomBytes(24).toString("hex");
    const hashedPassword = await bcryptjs.hash(randomPassword, 10);
    const username = await generateUniqueUsername(profile.name || profile.email.split("@")[0]);

    const created = await User.create({
      name: profile.name,
      username,
      email: profile.email,
      password: hashedPassword,
      avatar: profile.avatar || DEFAULT_AVATAR,
      roleId: defaultRole._id,
      status: "active",
    });

    user = await User.findById(created._id)
      .populate("roleId", "name slug permissions status")
      .lean();
    isNewUser = true;
  }

  const userDto = toUserDto(user);
  const token = signAccessToken(user._id);
  const { rawToken: refreshToken, expiresAt } = await issueRefreshToken({
    userId: user._id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  if (isNewUser) {
    emitUserEvent("userCreated", userDto);
  }

  return { user: userDto, token, refreshToken, refreshTokenExpiresAt: expiresAt, isNewUser };
};

export const rotateRefreshToken = async (rawToken, meta = {}) => {
  if (!rawToken) {
    throw new UnauthorizedError("Refresh token is required.", "NO_REFRESH_TOKEN");
  }

  const tokenHash = hashToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw new UnauthorizedError("Invalid refresh token.", "INVALID_REFRESH_TOKEN");
  }

  // OWASP theft detection: reuse of a revoked token invalidates the entire family
  if (stored.isRevoked) {
    await RefreshToken.updateMany({ familyId: stored.familyId }, { $set: { isRevoked: true } });
    throw new UnauthorizedError(
      "Refresh token reuse detected. All sessions in this family have been revoked.",
      "REFRESH_TOKEN_REUSE"
    );
  }

  if (stored.expiresAt <= new Date()) {
    stored.isRevoked = true;
    await stored.save();
    throw new UnauthorizedError("Refresh token expired.", "REFRESH_TOKEN_EXPIRED");
  }

  const user = await User.findById(stored.userId)
    .populate("roleId", "name slug permissions status")
    .lean();

  if (!user || user.status !== "active" || !user.roleId || user.roleId.status !== "active") {
    stored.isRevoked = true;
    await stored.save();
    throw new ForbiddenError("Account or role is no longer active.", "ACCOUNT_NOT_ACTIVE");
  }

  const nextToken = await issueRefreshToken({
    userId: user._id,
    familyId: stored.familyId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  stored.isRevoked = true;
  stored.replacedByHash = nextToken.tokenHash;
  await stored.save();

  const accessToken = signAccessToken(user._id);
  return {
    user: toUserDto(user),
    token: accessToken,
    refreshToken: nextToken.rawToken,
    refreshTokenExpiresAt: nextToken.expiresAt,
  };
};

export const revokeRefreshToken = async (rawToken) => {
  if (!rawToken) {
    throw new BadRequestError("Refresh token is required.", "NO_REFRESH_TOKEN");
  }
  const tokenHash = hashToken(rawToken);
  await RefreshToken.updateOne({ tokenHash }, { $set: { isRevoked: true } });
};

export const revokeAllUserTokens = async (userId) => {
  await RefreshToken.updateMany({ userId, isRevoked: false }, { $set: { isRevoked: true } });
};
