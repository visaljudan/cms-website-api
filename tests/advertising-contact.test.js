import request from "supertest";
import { createApp } from "../server/app.js";
import Ad from "../server/models/ad.model.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

describe("Advertising, Ad Tracking & Contacts Domains", () => {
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

  it("blocks unauthenticated access to advertisers, ad writes, placement writes, and contact admin routes", async () => {
    expect((await request(app).get("/api/v1/advertisers")).status).toBe(401);
    expect((await request(app).post("/api/v1/ads").send({})).status).toBe(401);
    expect((await request(app).post("/api/v1/ad-placements").send({})).status).toBe(401);
    expect((await request(app).get("/api/v1/contacts")).status).toBe(401);
  });

  it("fixes GET /ads?search crash, populates advertiser website, filters public ads, and tracks clicks/impressions", async () => {
    const advRes = await request(app)
      .post("/api/v1/advertisers")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        name: "Acme Corp",
        email: "ads@acme.com",
        company: "Acme",
        website: "https://acme.com",
        phone: "+15550100",
      });
    expect(advRes.status).toBe(201);
    const advertiserId = advRes.body.data._id;

    const placeRes = await request(app)
      .post("/api/v1/ad-placements")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        name: "Top Header",
        location: "home-top",
        dimensions: "728x90",
        type: "banner",
      });
    expect(placeRes.status).toBe(201);
    const adPlacementId = placeRes.body.data._id;

    // Verify adPlacement.type can be updated
    const patchPlace = await request(app)
      .patch(`/api/v1/ad-placements/${adPlacementId}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({ type: "inline" });
    expect(patchPlace.status).toBe(200);
    expect(patchPlace.body.data.type).toBe("inline");

    const now = Date.now();
    const activeStart = new Date(now - 3600_000).toISOString();
    const activeEnd = new Date(now + 86400_000).toISOString();

    // Reject javascript: targetUrl XSS & endDate <= startDate
    const xssAd = await request(app)
      .post("/api/v1/ads")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        advertiserId,
        adPlacementId,
        title: "XSS Ad",
        image: "https://acme.com/banner.png",
        targetUrl: "javascript:alert(1)",
        type: "banner",
        placement: "header",
        startDate: activeStart,
        endDate: activeEnd,
        budget: 500,
      });
    expect(xssAd.status).toBe(400);

    // Create valid active ad + paused ad
    const adRes = await request(app)
      .post("/api/v1/ads")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        advertiserId,
        adPlacementId,
        title: "Summer Promo",
        description: "Big discount",
        image: "https://acme.com/banner.png",
        targetUrl: "https://acme.com/summer",
        type: "banner",
        placement: "header",
        startDate: activeStart,
        endDate: activeEnd,
        budget: 1000,
        status: "active",
      });
    expect(adRes.status).toBe(201);
    // Fixed "webiste" typo -> website is populated!
    expect(adRes.body.data.advertiserId.website).toBe("https://acme.com");
    const adId = adRes.body.data._id;

    await request(app)
      .post("/api/v1/ads")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({
        advertiserId,
        adPlacementId,
        title: "Paused Promo",
        image: "https://acme.com/p.png",
        targetUrl: "https://acme.com/p",
        type: "banner",
        placement: "sidebar",
        startDate: activeStart,
        endDate: activeEnd,
        budget: 500,
        status: "paused",
      });

    // Search ads MUST NOT crash 500 on budget $regex!
    const searchRes = await request(app).get("/api/v1/ads?search=Promo");
    expect(searchRes.status).toBe(200);
    // Public sees ONLY active ad, without budget or advertiser email/phone
    expect(searchRes.body.data.total).toBe(1);
    expect(searchRes.body.data.data[0].budget).toBeUndefined();
    expect(searchRes.body.data.data[0].advertiserId.email).toBeUndefined();

    // Admin sees both active & paused ads with budget
    const adminAds = await request(app)
      .get("/api/v1/ads?search=Promo")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(adminAds.status).toBe(200);
    expect(adminAds.body.data.total).toBe(2);
    expect(adminAds.body.data.data[0].budget).toBeDefined();

    // Even as Admin, activeNow=true returns ONLY active in-window ads (used by public AdSlot)
    const adminActiveOnly = await request(app)
      .get("/api/v1/ads?search=Promo&activeNow=true")
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(adminActiveOnly.status).toBe(200);
    expect(adminActiveOnly.body.data.total).toBe(1);
    expect(adminActiveOnly.body.data.data[0].title).toBe("Summer Promo");

    // Track impression & click -> increments Ad counters & deduplicates repeat
    const imp1 = await request(app)
      .post("/api/v1/ads/track")
      .send({ adId, eventType: "impression" });
    expect(imp1.status).toBe(201);

    const imp2 = await request(app)
      .post("/api/v1/ads/track")
      .send({ adId, eventType: "impression" });
    expect(imp2.status).toBe(200);
    expect(imp2.body.data.deduplicated).toBe(true);

    const click1 = await request(app).post("/api/v1/ads/track").send({ adId, eventType: "click" });
    expect(click1.status).toBe(201);

    const adDoc = await Ad.findById(adId).lean();
    expect(adDoc.impressions).toBe(1);
    expect(adDoc.clicks).toBe(1);

    // Canonical stats endpoint protected by RBAC
    expect((await request(app).get(`/api/v1/ads/${adId}/stats`)).status).toBe(401);
    const statsRes = await request(app)
      .get(`/api/v1/ads/${adId}/stats`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toEqual({ impressions: 1, clicks: 1, ctr: 100 });

    // Cannot delete advertiser or placement while ads reference them
    expect(
      (
        await request(app)
          .delete(`/api/v1/advertisers/${advertiserId}`)
          .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      ).status
    ).toBe(409);
    expect(
      (
        await request(app)
          .delete(`/api/v1/ad-placements/${adPlacementId}`)
          .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      ).status
    ).toBe(409);
  });

  it("allows public contact submission and returns status in admin contact DTOs", async () => {
    const createRes = await request(app).post("/api/v1/contacts").send({
      name: "Alice",
      email: "alice@example.com",
      subject: "Support",
      message: "Need help with subscription",
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe("pending");

    const patchRes = await request(app)
      .patch(`/api/v1/contacts/${createRes.body.data._id}`)
      .set("Authorization", `Bearer ${seeded.tokens.adminToken}`)
      .send({ status: "resolved" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe("resolved");
  });
});
