import request from "supertest";
import { createApp } from "../server/app.js";
import User from "../server/models/user.model.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

describe("Users & Roles Domains — RBAC, Privilege Escalation & Pagination", () => {
  let app;
  let seeded;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    seeded = await seedBaseData();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it("blocks self-service admin privilege escalation via PATCH /api/v1/users/:id", async () => {
    const res = await request(app)
      .patch(`/api/v1/users/${seeded.users.normalUser._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({
        roleId: seeded.roles.adminRole._id.toString(),
        status: "active",
      });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("PRIVILEGE_ESCALATION_DENIED");
  });

  it("allows self profile update without leaking password or minting target JWT", async () => {
    const res = await request(app)
      .patch(`/api/v1/users/${seeded.users.normalUser._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({
        name: "Updated Reader",
        bio: "Tech enthusiast",
      });

    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe("Updated Reader");
    expect(res.body.data.user.bio).toBe("Tech enthusiast");
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toBeUndefined();
  });

  it("returns sanitized public projection for unauthenticated GET /users and full DTO + accurate admin filter total for admin", async () => {
    await User.findByIdAndUpdate(seeded.users.authorUser._id, { status: "suspended" });

    const publicRes = await request(app).get("/api/v1/users");
    expect(publicRes.status).toBe(200);
    // Suspended author hidden from public list
    expect(publicRes.body.data.total).toBe(2);
    expect(publicRes.body.data.data[0].email).toBeUndefined();
    expect(publicRes.body.data.data[0].password).toBeUndefined();

    // Admin filter with pagination should report accurate total across all pages
    const adminNonAdminRes = await request(app)
      .get("/api/v1/users?admin=false&limit=1&page=1")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(adminNonAdminRes.status).toBe(200);
    expect(adminNonAdminRes.body.data.data).toHaveLength(1);
    expect(adminNonAdminRes.body.data.total).toBe(2);
    expect(adminNonAdminRes.body.data.data[0].email).toBeDefined();
  });

  it("blocks admin self-demotion and self-deletion", async () => {
    const demoteRes = await request(app)
      .patch(`/api/v1/users/${seeded.users.adminUser._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({ roleId: seeded.roles.userRole._id.toString() });
    expect(demoteRes.status).toBe(403);

    const deleteRes = await request(app)
      .delete(`/api/v1/users/${seeded.users.adminUser._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(deleteRes.status).toBe(403);
  });

  it("persists role description on update and blocks deleting system or in-use roles", async () => {
    const createRes = await request(app)
      .post("/api/v1/roles")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        name: "Moderator",
        description: "Initial desc",
        permissions: [{ resource: "comments", actions: ["read", "delete"] }],
      });
    expect(createRes.status).toBe(201);
    const modRoleId = createRes.body.data._id;

    const updateRes = await request(app)
      .patch(`/api/v1/roles/${modRoleId}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({ description: "Updated moderator description" });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.description).toBe("Updated moderator description");

    // Cannot delete system role
    const delSystem = await request(app)
      .delete(`/api/v1/roles/${seeded.roles.adminRole._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(delSystem.status).toBe(403);

    // Assign custom role to a user, then verify delete is blocked with 409
    await User.findByIdAndUpdate(seeded.users.normalUser._id, { roleId: modRoleId });
    const delInUse = await request(app)
      .delete(`/api/v1/roles/${modRoleId}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(delInUse.status).toBe(409);
  });

  it("allows admin to create users via POST /api/v1/users without setting auth cookies and blocks non-admins", async () => {
    const forbiddenRes = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({
        name: "Unauthorized Create",
        username: "unauth_create",
        email: "unauth-create@example.com",
        password: "Password123!",
      });
    expect(forbiddenRes.status).toBe(403);

    const createRes = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        name: "Created Author",
        username: "created_author",
        email: "created-author@example.com",
        password: "Password123!",
        roleId: seeded.roles.authorRole._id.toString(),
        status: "active",
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.name).toBe("Created Author");
    expect(createRes.body.data.username).toBe("created_author");
    expect(createRes.body.data.roleId.slug).toBe("author");
    expect(createRes.body.data.password).toBeUndefined();
    expect(createRes.headers["set-cookie"]).toBeUndefined();
  });
});
