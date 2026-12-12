import { jest } from "@jest/globals";
import request from "supertest";
import { createApp } from "../server/app.js";
import { resetImageKitClient, setImageKitClientForTests } from "../server/config/imagekit.js";
import Article from "../server/models/article.model.js";
import MediaAsset from "../server/models/mediaAsset.model.js";
import { runFirebaseToImageKitMigration } from "../server/scripts/migrate-firebase-to-imagekit.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

const app = createApp();

const createMockImageKit = () => ({
  helper: {
    getAuthenticationParameters: jest.fn(() => ({
      token: "ik-test-token-123",
      expire: Math.floor(Date.now() / 1000) + 1800,
      signature: "ik-test-sig-abc",
    })),
  },
  files: {
    delete: jest.fn().mockResolvedValue(undefined),
    upload: jest.fn(async ({ fileName, folder }) => ({
      fileId: `ik_migrated_${fileName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12)}`,
      url: `https://ik.imagekit.io/demo${folder}/${fileName}`,
    })),
  },
});

describe("ImageKit Media Storage, RBAC & Lifecycle Migration", () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    resetImageKitClient();
  });

  afterAll(async () => {
    resetImageKitClient();
    await teardownTestDatabase();
  });

  it("enforces authentication, folder RBAC, and graceful 503 when ImageKit is unconfigured", async () => {
    const { tokens } = await seedBaseData();

    // Unauthenticated blocked
    const unauthRes = await request(app).get("/api/v1/media/auth?folder=articles");
    expect(unauthRes.status).toBe(401);

    // Unconfigured server returns 503 cleanly instead of crashing
    const unconfRes = await request(app)
      .get("/api/v1/media/auth?folder=articles")
      .set("Authorization", `Bearer ${tokens.adminToken}`);
    expect(unconfRes.status).toBe(503);
    expect(unconfRes.body.code).toBe("IMAGEKIT_NOT_CONFIGURED");

    // Configure mock ImageKit client
    const mockIk = createMockImageKit();
    setImageKitClientForTests(mockIk);

    // Regular user can upload own avatar, but cannot upload articles/category/ads
    const userAvatarRes = await request(app)
      .get("/api/v1/media/auth?folder=avatar")
      .set("Authorization", `Bearer ${tokens.userToken}`);
    expect(userAvatarRes.status).toBe(200);
    expect(userAvatarRes.body.data).toMatchObject({
      token: "ik-test-token-123",
      signature: "ik-test-sig-abc",
      folder: "/cms/avatar",
    });
    expect(userAvatarRes.body.data.privateKey).toBeUndefined();

    const userArticleRes = await request(app)
      .get("/api/v1/media/auth?folder=articles")
      .set("Authorization", `Bearer ${tokens.userToken}`);
    expect(userArticleRes.status).toBe(403);

    // Author can upload articles, but cannot upload ads or categories
    const authorArticleRes = await request(app)
      .get("/api/v1/media/auth?folder=articles")
      .set("Authorization", `Bearer ${tokens.authorToken}`);
    expect(authorArticleRes.status).toBe(200);

    const authorAdsRes = await request(app)
      .get("/api/v1/media/auth?folder=ads")
      .set("Authorization", `Bearer ${tokens.authorToken}`);
    expect(authorAdsRes.status).toBe(403);
  });

  it("registers media ownership and blocks unauthorized users from deleting others' ImageKit files", async () => {
    const { tokens } = await seedBaseData();
    const mockIk = createMockImageKit();
    setImageKitClientForTests(mockIk);

    const regRes = await request(app)
      .post("/api/v1/media/register")
      .set("Authorization", `Bearer ${tokens.authorToken}`)
      .send({
        fileId: "ik_file_author_01",
        url: "https://ik.imagekit.io/demo/cms/articles/hero.jpg",
        folder: "articles",
      });
    expect(regRes.status).toBe(201);

    // Another non-admin user cannot delete author's uploaded file
    const forbiddenDel = await request(app)
      .delete("/api/v1/media/ik_file_author_01")
      .set("Authorization", `Bearer ${tokens.userToken}`);
    expect(forbiddenDel.status).toBe(403);
    expect(mockIk.files.delete).not.toHaveBeenCalled();

    // Owner can delete their own uploaded file
    const ownerDel = await request(app)
      .delete("/api/v1/media/ik_file_author_01")
      .set("Authorization", `Bearer ${tokens.authorToken}`);
    expect(ownerDel.status).toBe(200);
    expect(mockIk.files.delete).toHaveBeenCalledWith("ik_file_author_01");
    expect(await MediaAsset.exists({ fileId: "ik_file_author_01" })).toBeFalsy();
  });

  it("persists thumbnailFileId and auto-deletes replaced or deleted ImageKit feature images while supporting legacy URLs", async () => {
    const { tokens } = await seedBaseData();
    const mockIk = createMockImageKit();
    setImageKitClientForTests(mockIk);

    const catRes = await request(app)
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${tokens.adminToken}`)
      .send({
        name: "Media Cat",
        description: "Test",
        image: "https://ik.imagekit.io/demo/cms/category/cat1.jpg",
        imageFileId: "ik_cat_01",
      });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data._id;

    // 1. Create article with ImageKit thumbnail + fileId
    const artRes = await request(app)
      .post("/api/v1/articles")
      .set("Authorization", `Bearer ${tokens.authorToken}`)
      .send({
        categoryId,
        title: "ImageKit Feature Image Story",
        content: "<p>Story body</p>",
        excerpt: "Excerpt",
        tags: ["media"],
        thumbnail: "https://ik.imagekit.io/demo/cms/articles/thumb1.jpg",
        thumbnailFileId: "ik_thumb_01",
        status: "published",
      });
    expect(artRes.status).toBe(201);
    expect(artRes.body.data.thumbnailFileId).toBe("ik_thumb_01");
    const articleId = artRes.body.data._id;

    // 2. Replace feature image -> old fileId must be deleted from ImageKit
    const updateRes = await request(app)
      .patch(`/api/v1/articles/${articleId}`)
      .set("Authorization", `Bearer ${tokens.authorToken}`)
      .send({
        thumbnail: "https://ik.imagekit.io/demo/cms/articles/thumb2.jpg",
        thumbnailFileId: "ik_thumb_02",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.thumbnailFileId).toBe("ik_thumb_02");
    expect(mockIk.files.delete).toHaveBeenCalledWith("ik_thumb_01");

    // 3. Delete article -> current fileId must be deleted from ImageKit
    const deleteRes = await request(app)
      .delete(`/api/v1/articles/${articleId}`)
      .set("Authorization", `Bearer ${tokens.authorToken}`);
    expect(deleteRes.status).toBe(200);
    expect(mockIk.files.delete).toHaveBeenCalledWith("ik_thumb_02");

    // 4. Legacy Firebase URL record (thumbnailFileId: null) deletes cleanly without calling ImageKit
    mockIk.files.delete.mockClear();
    const legacyRes = await request(app)
      .post("/api/v1/articles")
      .set("Authorization", `Bearer ${tokens.authorToken}`)
      .send({
        categoryId,
        title: "Legacy Firebase Story",
        content: "<p>Legacy</p>",
        excerpt: "Legacy excerpt",
        tags: ["legacy"],
        thumbnail:
          "https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/cms%2Farticles%2Fold.jpg?alt=media",
        status: "published",
      });
    expect(legacyRes.status).toBe(201);
    expect(legacyRes.body.data.thumbnailFileId).toBeNull();

    const delLegacy = await request(app)
      .delete(`/api/v1/articles/${legacyRes.body.data._id}`)
      .set("Authorization", `Bearer ${tokens.authorToken}`);
    expect(delLegacy.status).toBe(200);
    expect(mockIk.files.delete).not.toHaveBeenCalled();
  });

  it("runs Firebase-to-ImageKit migration safely in dry-run and execute modes", async () => {
    const { tokens } = await seedBaseData();
    const mockIk = createMockImageKit();
    setImageKitClientForTests(mockIk);

    const catRes = await request(app)
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${tokens.adminToken}`)
      .send({
        name: "Migration Cat",
        description: "Test",
        image:
          "https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/cms%2Fcategory%2Fcat.png?alt=media",
      });
    const categoryId = catRes.body.data._id;

    const artRes = await request(app)
      .post("/api/v1/articles")
      .set("Authorization", `Bearer ${tokens.adminToken}`)
      .send({
        categoryId,
        title: "Migrate Me",
        content:
          '<p>Body <img src="https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/cms%2Farticles%2Finline.png?alt=media" /></p>',
        excerpt: "Excerpt",
        tags: ["migration"],
        thumbnail:
          "https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/cms%2Farticles%2Fcover.png?alt=media",
        status: "published",
      });

    // Dry run must NOT call ImageKit or modify records
    const drySummary = await runFirebaseToImageKitMigration({ execute: false });
    expect(drySummary.mode).toBe("dry-run");
    expect(drySummary.scanned["Article.thumbnail"]).toBe(1);
    expect(drySummary.scanned["Category.image"]).toBe(1);
    expect(drySummary.scanned["Article.content (inline)"]).toBe(1);
    expect(mockIk.files.upload).not.toHaveBeenCalled();

    // Execute copies to ImageKit and updates URLs + fileIds
    const execSummary = await runFirebaseToImageKitMigration({ execute: true });
    expect(execSummary.mode).toBe("execute");
    expect(execSummary.migrated).toHaveLength(3);
    expect(execSummary.failed).toHaveLength(0);

    const updatedArticle = await Article.findById(artRes.body.data._id).lean();
    expect(updatedArticle.thumbnail).toContain("https://ik.imagekit.io/demo/cms/articles/");
    expect(updatedArticle.thumbnailFileId).toBeTruthy();
    expect(updatedArticle.content).toContain("https://ik.imagekit.io/demo/cms/articles/");
    expect(updatedArticle.content).not.toContain("firebasestorage.googleapis.com");
  });
});
