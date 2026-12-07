import { createServer } from "node:http";
import { io as createClient } from "socket.io-client";
import request from "supertest";
import { createApp } from "../server/app.js";
import { closeSocket, initSocket } from "../server/core/socket.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

describe("Core Security, Regex Safety, Sanitization & Socket.IO Isolation", () => {
  let app;
  let httpServer;
  let serverPort;
  let seeded;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
    httpServer = createServer(app);
    initSocket(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        serverPort = httpServer.address().port;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await clearTestDatabase();
    seeded = await seedBaseData();
  });

  afterAll(async () => {
    await closeSocket();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
    await teardownTestDatabase();
  });

  it("sets Helmet security headers and X-Request-Id", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("safely escapes regex metacharacters in search queries without crashing", async () => {
    const res = await request(app).get("/api/v1/articles?search=(a+)+[");
    expect(res.status).toBe(200);
    expect(res.body.data.data).toEqual([]);
  });

  it("rejects excessive pagination limit > 100 and strips NoSQL $ operators", async () => {
    const limitRes = await request(app).get("/api/v1/articles?limit=5000");
    expect(limitRes.status).toBe(400);

    const nosqlRes = await request(app)
      .post("/api/v1/auth/signin")
      .send({
        usernameOrEmail: { $ne: null },
        password: "Password123!",
      });
    expect(nosqlRes.status).toBe(400);
  });

  it("isolates admin Socket.IO events from unauthenticated clients and never leaks passwords", async () => {
    const baseUrl = `http://127.0.0.1:${serverPort}`;

    const publicSocket = createClient(baseUrl, { transports: ["websocket"] });
    const adminSocket = createClient(baseUrl, {
      transports: ["websocket"],
      auth: { token: seeded.tokens.adminToken },
    });

    await Promise.all([
      new Promise((resolve) => publicSocket.on("connect", resolve)),
      new Promise((resolve) => adminSocket.on("connect", resolve)),
    ]);

    let publicReceivedContact = false;
    publicSocket.on("contactCreated", () => {
      publicReceivedContact = true;
    });

    let publicReceivedUser = false;
    publicSocket.on("userCreated", () => {
      publicReceivedUser = true;
    });

    const adminUserEventPromise = new Promise((resolve) => {
      adminSocket.once("userCreated", resolve);
    });
    const adminContactEventPromise = new Promise((resolve) => {
      adminSocket.once("contactCreated", resolve);
    });

    await request(app).post("/api/v1/contacts").send({
      name: "Private Lead",
      email: "private@example.com",
      subject: "Secret",
      message: "Confidential inquiry",
    });

    await request(app).post("/api/v1/auth/signup").send({
      name: "Socket Signup",
      username: "socketsignup",
      email: "socketsignup@example.com",
      password: "Password123!",
    });

    const [adminContactPayload, adminUserPayload] = await Promise.all([
      adminContactEventPromise,
      adminUserEventPromise,
    ]);

    // Wait briefly to confirm public socket receives nothing
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(adminContactPayload.email).toBe("private@example.com");
    expect(adminUserPayload.username).toBe("socketsignup");
    expect(adminUserPayload.password).toBeUndefined();
    expect(publicReceivedContact).toBe(false);
    expect(publicReceivedUser).toBe(false);

    publicSocket.disconnect();
    adminSocket.disconnect();
  });
});
