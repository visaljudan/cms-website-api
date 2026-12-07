import request from "supertest";
import { createApp } from "../server/app.js";
import User from "../server/models/user.model.js";
import { setGoogleTokenVerifier } from "../server/services/auth.service.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

describe("Auth Domain — Security, Lifecycle & Refresh Token Rotation", () => {
  let app;
  let seeded;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    setGoogleTokenVerifier(null);
    seeded = await seedBaseData();
  });

  afterAll(async () => {
    setGoogleTokenVerifier(null);
    await teardownTestDatabase();
  });

  it("signs up a new user with default active status & user role, ignoring injected roleId/status", async () => {
    const res = await request(app).post("/api/v1/auth/signup").send({
      name: "New Reader",
      username: "NewReader",
      email: "NEW@example.com",
      password: "StrongPassword123",
      roleId: seeded.roles.adminRole._id.toString(),
      status: "banned",
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.status).toBe("active");
    expect(res.body.data.user.roleId.slug).toBe("user");
    expect(res.body.data.user.email).toBe("new@example.com");
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
  });

  it("signs in case-insensitively and returns generic 401 for wrong credentials", async () => {
    const okRes = await request(app).post("/api/v1/auth/signin").send({
      usernameOrEmail: "READER@EXAMPLE.COM",
      password: "Password123!",
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.token).toBeTruthy();
    expect(okRes.body.data.user.password).toBeUndefined();

    const wrongPass = await request(app).post("/api/v1/auth/signin").send({
      usernameOrEmail: "reader@example.com",
      password: "WrongPassword!",
    });
    const wrongUser = await request(app).post("/api/v1/auth/signin").send({
      usernameOrEmail: "nobody@example.com",
      password: "Password123!",
    });

    expect(wrongPass.status).toBe(401);
    expect(wrongUser.status).toBe(401);
    expect(wrongPass.body.message).toBe(wrongUser.body.message);
  });

  it("blocks banned or suspended users on signin and authenticated routes", async () => {
    await User.findByIdAndUpdate(seeded.users.normalUser._id, { status: "banned" });

    const signinRes = await request(app).post("/api/v1/auth/signin").send({
      usernameOrEmail: "reader@example.com",
      password: "Password123!",
    });
    expect(signinRes.status).toBe(403);

    const protectedRes = await request(app)
      .get("/api/v1/saves")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`);
    expect(protectedRes.status).toBe(403);
  });

  it("blocks unauthenticated Google account takeover (rejects raw email without verified idToken)", async () => {
    const attackRes = await request(app).post("/api/v1/auth/google").send({
      email: "admin@example.com",
      roleId: seeded.roles.adminRole._id.toString(),
    });
    expect(attackRes.status).toBe(400);

    // Now simulate verified Firebase token via injected test verifier
    setGoogleTokenVerifier(async (token) => {
      if (token !== "valid-firebase-id-token-123456") {
        throw new Error("bad token");
      }
      return {
        email: "oauthuser@example.com",
        name: "OAuth User",
        avatar: "https://example.com/oauth.png",
      };
    });

    const signupRes = await request(app).post("/api/v1/auth/google").send({
      idToken: "valid-firebase-id-token-123456",
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.data.user.email).toBe("oauthuser@example.com");
    expect(signupRes.body.data.user.roleId.slug).toBe("user");
  });

  it("rotates refresh tokens and revokes entire session family on reuse detection", async () => {
    const signinRes = await request(app).post("/api/v1/auth/signin").send({
      usernameOrEmail: "reader@example.com",
      password: "Password123!",
    });
    const rt1 = signinRes.body.data.refreshToken;

    const refreshRes1 = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: rt1 });
    expect(refreshRes1.status).toBe(200);
    const rt2 = refreshRes1.body.data.refreshToken;
    expect(rt2).not.toBe(rt1);

    // Replaying rt1 triggers theft detection and revokes rt2 as well!
    const replayRes = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: rt1 });
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.code).toBe("REFRESH_TOKEN_REUSE");

    const rt2AfterTheft = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: rt2 });
    expect(rt2AfterTheft.status).toBe(401);
  });

  it("revokes session on logout", async () => {
    const signinRes = await request(app).post("/api/v1/auth/signin").send({
      usernameOrEmail: "reader@example.com",
      password: "Password123!",
    });
    const rt = signinRes.body.data.refreshToken;

    const logoutRes = await request(app).post("/api/v1/auth/logout").send({ refreshToken: rt });
    expect(logoutRes.status).toBe(200);

    const reuseRes = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: rt });
    expect(reuseRes.status).toBe(401);
  });
});
