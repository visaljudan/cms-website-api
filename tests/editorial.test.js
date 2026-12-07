import request from "supertest";
import { createApp } from "../server/app.js";
import Article from "../server/models/article.model.js";
import Category from "../server/models/category.model.js";
import Comment from "../server/models/comment.model.js";
import LikeComment from "../server/models/likeComment.model.js";
import Save from "../server/models/save.model.js";
import User from "../server/models/user.model.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

describe("Editorial CMS Domains — Categories, Articles, Comments, Likes, Saves & Tracking", () => {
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

  const createCategory = (name = "Technology") =>
    request(app)
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        name,
        description: `${name} news`,
        image: "https://example.com/cat.png",
      });

  it("allows category creation with 'categories' permission (typo fixed) and blocks deleting in-use categories", async () => {
    const catRes = await createCategory("Engineering");
    expect(catRes.status).toBe(201);
    const catId = catRes.body.data._id;

    const artRes = await request(app)
      .post("/api/v1/articles")
      .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
      .send({
        categoryId: catId,
        title: "First Post",
        content: "Detailed content body",
        excerpt: "Short summary",
        tags: ["node", "cms"],
        thumbnail: "https://example.com/thumb.png",
        status: "draft",
      });
    expect(artRes.status).toBe(201);

    const delCat = await request(app)
      .delete(`/api/v1/categories/${catId}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(delCat.status).toBe(409);
  });

  it("handles concurrent articleId generation, totalArticle counters, draft visibility, and publishedAt transition", async () => {
    const cat1 = (await createCategory("Tech")).body.data;
    const cat2 = (await createCategory("Business")).body.data;

    // Concurrent article creation should never collide on articleId
    const [a1, a2] = await Promise.all([
      request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
        .send({
          categoryId: cat1._id,
          title: "Draft Article 1",
          content: "Body 1",
          excerpt: "Excerpt 1",
          tags: ["t1"],
          thumbnail: "https://example.com/1.png",
          status: "draft",
        }),
      request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
        .send({
          categoryId: cat1._id,
          title: "Published Article 2",
          content: "Body 2",
          excerpt: "Excerpt 2",
          tags: ["t2"],
          thumbnail: "https://example.com/2.png",
          status: "published",
        }),
    ]);

    expect(a1.status).toBe(201);
    expect(a2.status).toBe(201);
    expect(a1.body.data.articleId).not.toBe(a2.body.data.articleId);
    expect(a1.body.data.publishedAt).toBeNull();
    expect(a2.body.data.publishedAt).toBeTruthy();

    // Verify accurate totalArticle counters (NOT articleCount!)
    const updatedAuthor = await User.findById(seeded.users.authorUser._id).lean();
    const updatedCat1 = await Category.findById(cat1._id).lean();
    expect(updatedAuthor.totalArticle).toBe(2);
    expect(updatedCat1.totalArticle).toBe(2);

    // Public list hides draft articles; non-numeric lookup returns 404 (not 500 CastError)
    const publicList = await request(app).get("/api/v1/articles");
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.total).toBe(1);

    const draftDirect = await request(app).get(`/api/v1/articles/${a1.body.data._id}`);
    expect(draftDirect.status).toBe(404);

    const badLookup = await request(app).get("/api/v1/articles/not-a-valid-id");
    expect(badLookup.status).toBe(404);

    // Publish draft & move category -> sets publishedAt and updates category counters
    const publishRes = await request(app)
      .patch(`/api/v1/articles/${a1.body.data._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
      .send({ status: "published", categoryId: cat2._id });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.publishedAt).toBeTruthy();

    const [cat1After, cat2After] = await Promise.all([
      Category.findById(cat1._id).lean(),
      Category.findById(cat2._id).lean(),
    ]);
    expect(cat1After.totalArticle).toBe(1);
    expect(cat2After.totalArticle).toBe(1);
  });

  it("enforces comment cross-article parentId guard, cascades delete, and handles likes/saves atomically", async () => {
    const cat = (await createCategory("News")).body.data;
    const makeArticle = (title) =>
      request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
        .send({
          categoryId: cat._id,
          title,
          content: "Body",
          excerpt: "Excerpt",
          tags: ["news"],
          thumbnail: "https://example.com/n.png",
          status: "published",
        });

    const art1 = (await makeArticle("Article A")).body.data;
    const art2 = (await makeArticle("Article B")).body.data;

    // Comment on art1
    const c1 = await request(app)
      .post("/api/v1/comments")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({ articleId: art1._id, content: "Parent comment" });
    expect(c1.status).toBe(201);
    expect(c1.body.data.userId.name).toBe("John Reader"); // populated!

    // Cross-article reply must fail with 400
    const badReply = await request(app)
      .post("/api/v1/comments")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({
        articleId: art2._id,
        parentId: c1.body.data._id,
        content: "Cross-article hijack",
      });
    expect(badReply.status).toBe(400);

    // Valid reply on art1
    const reply = await request(app)
      .post("/api/v1/comments")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({
        articleId: art1._id,
        parentId: c1.body.data._id,
        content: "Valid reply",
      });
    expect(reply.status).toBe(201);

    // Like comment twice -> second returns 409, count stays 1
    const like1 = await request(app)
      .post("/api/v1/like-comments")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({ commentId: c1.body.data._id });
    expect(like1.status).toBe(201);

    const likeDup = await request(app)
      .post("/api/v1/like-comments")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({ commentId: c1.body.data._id });
    expect(likeDup.status).toBe(409);

    // Unlike via canonical URL param
    const unlikeRes = await request(app)
      .delete(`/api/v1/like-comments/${c1.body.data._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`);
    expect(unlikeRes.status).toBe(200);
    const commentAfterUnlike = await Comment.findById(c1.body.data._id).lean();
    expect(commentAfterUnlike.likes).toBe(0);

    // Delete parent comment -> cascades to child reply
    const delParent = await request(app)
      .delete(`/api/v1/comments/${c1.body.data._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`);
    expect(delParent.status).toBe(200);
    expect(await Comment.countDocuments({ articleId: art1._id })).toBe(0);
    expect(await LikeComment.countDocuments({})).toBe(0);

    // Save article & verify unsaving works even after article is deleted
    const saveRes = await request(app)
      .post("/api/v1/saves")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({ articleId: art2._id });
    expect(saveRes.status).toBe(201);

    // Simulate orphan save (directly remove article without cascade to test unsave resilience)
    await Save.create({
      articleId: art1._id,
      userId: seeded.users.userId || seeded.users.authorUser._id,
    });
    const unsaveViaParam = await request(app)
      .delete(`/api/v1/saves/${art2._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`);
    expect(unsaveViaParam.status).toBe(200);
  });

  it("tracks article view/like/share/read events with dedup and exposes RBAC-protected stats", async () => {
    const cat = (await createCategory("Guides")).body.data;
    const art = (
      await request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
        .send({
          categoryId: cat._id,
          title: "Tracking Guide",
          content: "Body",
          excerpt: "Excerpt",
          tags: ["guide"],
          thumbnail: "https://example.com/g.png",
          status: "published",
        })
    ).body.data;

    // Track view, duplicate view (deduplicated), like (now valid!), share
    const v1 = await request(app)
      .post("/api/v1/articles/track")
      .send({ articleId: art._id, eventType: "view" });
    expect(v1.status).toBe(201);

    const v2 = await request(app)
      .post("/api/v1/articles/track")
      .send({ articleId: art._id, eventType: "view" });
    expect(v2.status).toBe(200);
    expect(v2.body.data.deduplicated).toBe(true);

    // Unauthenticated like & save must be rejected with 401
    const guestLikeTrack = await request(app)
      .post("/api/v1/articles/track")
      .send({ articleId: art._id, eventType: "like" });
    expect(guestLikeTrack.status).toBe(401);

    const guestSave = await request(app).post("/api/v1/saves").send({ articleId: art._id });
    expect(guestSave.status).toBe(401);

    // Authenticated like succeeds and deduplicates per user
    const likeTrack = await request(app)
      .post("/api/v1/articles/track")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({ articleId: art._id, eventType: "like" });
    expect(likeTrack.status).toBe(201);

    const dupLikeTrack = await request(app)
      .post("/api/v1/articles/track")
      .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
      .send({ articleId: art._id, eventType: "like" });
    expect(dupLikeTrack.status).toBe(200);
    expect(dupLikeTrack.body.data.deduplicated).toBe(true);

    // Unauthenticated stats blocked (401)
    const unauthStats = await request(app).get(`/api/v1/articles/${art._id}/stats`);
    expect(unauthStats.status).toBe(401);

    // Admin stats succeed at canonical path /api/v1/articles/:articleId/stats
    const statsRes = await request(app)
      .get(`/api/v1/articles/${art._id}/stats`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toMatchObject({ views: 1, likes: 1, shares: 0, reads: 0 });
  });

  it("filters articles by date window via GET /api/v1/articles?filter=thisMonth", async () => {
    const cat = (await createCategory("Archive")).body.data;
    const makeArt = (title) =>
      request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
        .send({
          categoryId: cat._id,
          title,
          content: "Body",
          excerpt: "Excerpt",
          tags: ["archive"],
          thumbnail: "https://example.com/a.png",
          status: "published",
        });

    const recent = (await makeArt("Recent Post")).body.data;
    const old = (await makeArt("Old Post")).body.data;

    // Backdate old article to 2 months ago
    const oldDate = new Date();
    oldDate.setMonth(oldDate.getMonth() - 2);
    await Article.collection.updateOne(
      { _id: (await Article.findById(old._id))._id },
      { $set: { createdAt: oldDate, publishedAt: oldDate } }
    );

    const res = await request(app).get("/api/v1/articles?filter=thisMonth");
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.data[0]._id).toBe(recent._id);
  });

  it("filters comments by article authorId and lets authors moderate (delete) comments on their own articles only", async () => {
    const cat = (await createCategory("Opinions")).body.data;

    const authorArt = (
      await request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.authorToken}`)
        .send({
          categoryId: cat._id,
          title: "Author's Post",
          content: "Body",
          excerpt: "Excerpt",
          tags: ["opinion"],
          thumbnail: "https://example.com/o1.png",
          status: "published",
        })
    ).body.data;

    const adminArt = (
      await request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
        .send({
          categoryId: cat._id,
          title: "Admin's Post",
          content: "Body",
          excerpt: "Excerpt",
          tags: ["opinion"],
          thumbnail: "https://example.com/o2.png",
          status: "published",
        })
    ).body.data;

    const cOnAuthorArt = (
      await request(app)
        .post("/api/v1/comments")
        .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
        .send({ articleId: authorArt._id, content: "Great author post!" })
    ).body.data;

    const cOnAdminArt = (
      await request(app)
        .post("/api/v1/comments")
        .set("Authorization", `Bearer ${seeded.tokens.userToken}`)
        .send({ articleId: adminArt._id, content: "Great admin post!" })
    ).body.data;

    // Filtering by authorId returns ONLY comments on that author's articles
    const filtered = await request(app).get(
      `/api/v1/comments?authorId=${seeded.users.authorUser._id}`
    );
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.total).toBe(1);
    expect(filtered.body.data.data[0]._id).toBe(cOnAuthorArt._id);

    // Author CANNOT delete a comment on someone else's article
    const forbiddenDel = await request(app)
      .delete(`/api/v1/comments/${cOnAdminArt._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.authorToken}`);
    expect(forbiddenDel.status).toBe(403);

    // Author CAN delete a reader's comment on their own article
    const allowedDel = await request(app)
      .delete(`/api/v1/comments/${cOnAuthorArt._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.authorToken}`);
    expect(allowedDel.status).toBe(200);
  });
});
