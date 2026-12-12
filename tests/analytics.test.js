import request from "supertest";
import { createApp } from "../server/app.js";
import AnalyticsDailyRollup from "../server/models/analyticsDailyRollup.model.js";
import AnalyticsEvent from "../server/models/analyticsEvent.model.js";
import AnalyticsSession from "../server/models/analyticsSession.model.js";
import ArticleTracking from "../server/models/articleTracking.model.js";
import {
  classifyTrafficSource,
  extractReferrerDomain,
  hashIpAddress,
  isBotUserAgent,
  parseUserAgent,
  sanitizeMetadata,
} from "../server/utils/analytics.util.js";
import {
  clearTestDatabase,
  seedBaseData,
  setupTestDatabase,
  teardownTestDatabase,
} from "./setup.js";

const app = createApp();

const DESKTOP_CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const MOBILE_SAFARI_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const TABLET_ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";

describe("Visitor Analytics & Tracking Hardening", () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  describe("Privacy, UA Parser, Bot Filter & Traffic Source Utilities", () => {
    it("hashes IP addresses deterministically per UTC day without exposing raw IP", () => {
      const date = new Date("2026-06-15T10:00:00.000Z");
      const hash1 = hashIpAddress("203.0.113.42", date);
      const hash2 = hashIpAddress("::ffff:203.0.113.42", date);
      const nextDayHash = hashIpAddress("203.0.113.42", new Date("2026-06-16T10:00:00.000Z"));

      expect(hash1).toHaveLength(32);
      expect(hash1).toBe(hash2);
      expect(hash1).not.toContain("203.0.113.42");
      expect(hash1).not.toBe(nextDayHash);
    });

    it("detects bots and allows real browsers", () => {
      expect(
        isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")
      ).toBe(true);
      expect(isBotUserAgent("curl/8.4.0")).toBe(true);
      expect(isBotUserAgent("HeadlessChrome/125.0.0.0")).toBe(true);
      expect(isBotUserAgent(DESKTOP_CHROME_UA)).toBe(false);
      expect(isBotUserAgent(MOBILE_SAFARI_UA)).toBe(false);
    });

    it("parses desktop, mobile, and tablet user agents accurately", () => {
      expect(parseUserAgent(DESKTOP_CHROME_UA)).toEqual({
        deviceType: "desktop",
        browser: "Chrome",
        os: "Windows",
      });
      expect(parseUserAgent(MOBILE_SAFARI_UA)).toEqual({
        deviceType: "mobile",
        browser: "Safari",
        os: "iOS",
      });
      expect(parseUserAgent(TABLET_ANDROID_UA)).toEqual({
        deviceType: "tablet",
        browser: "Chrome",
        os: "Android",
      });
    });

    it("classifies direct, search, social, referral, and UTM campaign sources", () => {
      expect(classifyTrafficSource({ referrerDomain: "", utm: {} })).toBe("direct");
      expect(classifyTrafficSource({ referrerDomain: "google.com", utm: {} })).toBe("search");
      expect(classifyTrafficSource({ referrerDomain: "x.com", utm: {} })).toBe("social");
      expect(classifyTrafficSource({ referrerDomain: "news.ycombinator.com", utm: {} })).toBe(
        "referral"
      );
      expect(
        classifyTrafficSource({
          referrerDomain: "google.com",
          utm: { source: "newsletter", medium: "email", campaign: "weekly-digest" },
        })
      ).toBe("campaign");
      expect(extractReferrerDomain("https://www.google.com/search?q=cms", "mysite.com")).toBe(
        "google.com"
      );
      expect(extractReferrerDomain("https://mysite.com/about", "mysite.com")).toBe("");
    });

    it("strips sensitive keys from metadata", () => {
      const cleaned = sanitizeMetadata({
        scrollDepth: 75,
        password: "secret",
        userEmail: "reader@example.com",
        authToken: "abc",
        shareChannel: "clipboard",
      });
      expect(cleaned).toEqual({ scrollDepth: 75, shareChannel: "clipboard" });
    });
  });

  describe("Analytics Collection, Deduplication, Privacy & Reporting API", () => {
    it("collects events, deduplicates eventId & rapid views, filters bots/admin paths, and reports accurate metrics", async () => {
      const { tokens } = await seedBaseData();

      // 1. Bot request should be filtered out completely
      const botRes = await request(app)
        .post("/api/v1/analytics/collect")
        .set("User-Agent", "Mozilla/5.0 (compatible; Googlebot/2.1)")
        .send({
          eventId: "evt-bot-0001",
          sessionId: "sess-bot-0001",
          visitorId: "vis-bot-0001",
          type: "page_view",
          path: "/",
        });
      expect(botRes.status).toBe(200);
      expect(botRes.body.data).toEqual({ accepted: 0, deduplicated: 0, filtered: 1 });

      // 2. Admin route should be filtered out
      const adminPathRes = await request(app)
        .post("/api/v1/analytics/collect")
        .set("User-Agent", DESKTOP_CHROME_UA)
        .send({
          eventId: "evt-admin-0001",
          sessionId: "sess-admin-0001",
          visitorId: "vis-admin-0001",
          type: "page_view",
          path: "/admin/dashboard",
        });
      expect(adminPathRes.status).toBe(200);
      expect(adminPathRes.body.data.filtered).toBe(1);

      // 3. Session 1 (Visitor A, Desktop Windows Chrome, Search referrer, multi-page + engaged)
      const now = Date.now();
      const s1Res = await request(app)
        .post("/api/v1/analytics/collect")
        .set("User-Agent", DESKTOP_CHROME_UA)
        .send({
          events: [
            {
              eventId: "evt-s1-pv-01",
              sessionId: "sess-a-0001",
              visitorId: "visitor-a-0001",
              isReturning: false,
              type: "page_view",
              path: "/",
              referrer: "https://www.google.com/search?q=editorial+cms",
              occurredAt: new Date(now - 20_000).toISOString(),
            },
            // Duplicate eventId (must be deduplicated)
            {
              eventId: "evt-s1-pv-01",
              sessionId: "sess-a-0001",
              visitorId: "visitor-a-0001",
              type: "page_view",
              path: "/",
              occurredAt: new Date(now - 19_500).toISOString(),
            },
            // Rapid duplicate page_view on same path within 2s (must be deduplicated)
            {
              eventId: "evt-s1-pv-01-rapid",
              sessionId: "sess-a-0001",
              visitorId: "visitor-a-0001",
              type: "page_view",
              path: "/",
              occurredAt: new Date(now - 19_000).toISOString(),
            },
            {
              eventId: "evt-s1-leave-01",
              sessionId: "sess-a-0001",
              visitorId: "visitor-a-0001",
              type: "page_leave",
              path: "/",
              durationMs: 12_000,
              scrollDepth: 65,
              occurredAt: new Date(now - 8_000).toISOString(),
            },
            {
              eventId: "evt-s1-pv-02",
              sessionId: "sess-a-0001",
              visitorId: "visitor-a-0001",
              type: "page_view",
              path: "/article/101",
              referrerPath: "/",
              occurredAt: new Date(now - 8_000).toISOString(),
            },
            {
              eventId: "evt-s1-ev-01",
              sessionId: "sess-a-0001",
              visitorId: "visitor-a-0001",
              type: "custom_event",
              eventName: "article_read",
              path: "/article/101",
              occurredAt: new Date(now - 2_000).toISOString(),
            },
          ],
        });

      expect(s1Res.status).toBe(201);
      expect(s1Res.body.data).toEqual({ accepted: 4, deduplicated: 2, filtered: 0 });

      // 4. Session 2 (Visitor A returning via text/plain sendBeacon, Mobile iOS Safari, Campaign UTM, bounced)
      const beaconPayload = JSON.stringify({
        events: [
          {
            eventId: "evt-s2-pv-01",
            sessionId: "sess-a-0002",
            visitorId: "visitor-a-0001",
            type: "page_view",
            path: "/categories",
            utm: { source: "newsletter", medium: "email", campaign: "spring-launch" },
            occurredAt: new Date(now - 1_000).toISOString(),
          },
        ],
      });

      const s2Res = await request(app)
        .post("/api/v1/analytics/collect")
        .set("User-Agent", MOBILE_SAFARI_UA)
        .set("Content-Type", "text/plain")
        .send(beaconPayload);

      expect(s2Res.status).toBe(201);
      expect(s2Res.body.data.accepted).toBe(1);

      // Verify raw IP is never persisted on AnalyticsSession
      const storedSession = await AnalyticsSession.findOne({ sessionId: "sess-a-0001" }).lean();
      expect(storedSession).toBeTruthy();
      expect(storedSession.ipHash).toHaveLength(32);
      expect(storedSession.ipAddress).toBeUndefined();
      expect(storedSession.isBounce).toBe(false);
      expect(storedSession.landingPage).toBe("/");
      expect(storedSession.exitPage).toBe("/article/101");

      const returningSession = await AnalyticsSession.findOne({ sessionId: "sess-a-0002" }).lean();
      expect(returningSession.isReturning).toBe(true);
      expect(returningSession.isBounce).toBe(true);

      // Verify permanent daily rollup recorded totals
      const rollups = await AnalyticsDailyRollup.find({}).lean();
      expect(rollups.length).toBeGreaterThanOrEqual(1);
      const totalRollupSessions = rollups.reduce((acc, r) => acc + r.sessions, 0);
      expect(totalRollupSessions).toBe(2);

      // Verify RBAC enforcement on reporting endpoints
      const unauthRes = await request(app).get("/api/v1/analytics/overview");
      expect(unauthRes.status).toBe(401);

      const authorRes = await request(app)
        .get("/api/v1/analytics/overview")
        .set("Authorization", `Bearer ${tokens.authorToken}`);
      expect(authorRes.status).toBe(403);

      // Verify Overview KPIs match ingested events exactly
      const overviewRes = await request(app)
        .get("/api/v1/analytics/overview?preset=7d")
        .set("Authorization", `Bearer ${tokens.adminToken}`);
      expect(overviewRes.status).toBe(200);
      const m = overviewRes.body.data.metrics;
      expect(m.totalSessions).toBe(2);
      expect(m.uniqueVisitors).toBe(1);
      expect(m.returningVisitors).toBe(1);
      expect(m.pageViews).toBe(3);
      expect(m.uniquePageViews).toBe(3);
      expect(m.bounceRate).toBe(50);
      expect(m.customEvents).toBe(1);
      expect(m.avgSessionDurationMs).toBe(6000); // 12000ms / 2 sessions

      // Verify Trends
      const trendsRes = await request(app)
        .get("/api/v1/analytics/trends?preset=7d&granularity=day")
        .set("Authorization", `Bearer ${tokens.adminToken}`);
      expect(trendsRes.status).toBe(200);
      expect(trendsRes.body.data.series.length).toBeGreaterThanOrEqual(7);
      const trendSessions = trendsRes.body.data.series.reduce((acc, b) => acc + b.sessions, 0);
      expect(trendSessions).toBe(2);

      // Verify Pages & Navigation Paths
      const pagesRes = await request(app)
        .get("/api/v1/analytics/pages?preset=7d")
        .set("Authorization", `Bearer ${tokens.adminToken}`);
      expect(pagesRes.status).toBe(200);
      expect(pagesRes.body.data.topPages).toHaveLength(3);
      expect(pagesRes.body.data.navigationPaths).toEqual([
        { from: "/", to: "/article/101", transitions: 1 },
      ]);

      // Verify Traffic Sources & Campaigns
      const sourcesRes = await request(app)
        .get("/api/v1/analytics/sources?preset=7d")
        .set("Authorization", `Bearer ${tokens.adminToken}`);
      expect(sourcesRes.status).toBe(200);
      expect(sourcesRes.body.data.sources.map((s) => s.source).sort()).toEqual([
        "campaign",
        "search",
      ]);
      expect(sourcesRes.body.data.topReferrers[0].domain).toBe("google.com");
      expect(sourcesRes.body.data.campaigns[0].campaign).toBe("spring-launch");

      // Verify Devices, Browsers, OS
      const devicesRes = await request(app)
        .get("/api/v1/analytics/devices?preset=7d")
        .set("Authorization", `Bearer ${tokens.adminToken}`);
      expect(devicesRes.status).toBe(200);
      expect(devicesRes.body.data.devices.map((d) => d.name).sort()).toEqual(["desktop", "mobile"]);
      expect(devicesRes.body.data.browsers.map((b) => b.name).sort()).toEqual(["Chrome", "Safari"]);

      // Verify Engagement
      const engagementRes = await request(app)
        .get("/api/v1/analytics/engagement?preset=7d")
        .set("Authorization", `Bearer ${tokens.adminToken}`);
      expect(engagementRes.status).toBe(200);
      expect(engagementRes.body.data.events).toEqual([
        { eventName: "article_read", count: 1, uniqueSessions: 1 },
      ]);

      const totalEventsStored = await AnalyticsEvent.countDocuments({});
      expect(totalEventsStored).toBe(5);
    });

    it("hardens article tracking against bots, raw IP storage, and unbounded metadata, and exposes likedByMe", async () => {
      const { tokens } = await seedBaseData();

      const catRes = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${tokens.adminToken}`)
        .send({
          name: "Analytics Test Cat",
          description: "Desc",
          image: "https://example.com/cat.png",
        });
      expect(catRes.status).toBe(201);
      const categoryId = catRes.body.data._id;

      const artRes = await request(app)
        .post("/api/v1/articles")
        .set("Authorization", `Bearer ${tokens.adminToken}`)
        .send({
          categoryId,
          title: "Privacy First Analytics",
          content: "<p>Hello readers</p>",
          excerpt: "Short excerpt",
          tags: ["analytics"],
          thumbnail: "https://example.com/thumb.png",
          status: "published",
        });
      const articleId = artRes.body.data._id;

      // Rejects unlisted arbitrary metadata keys
      const badMetaRes = await request(app)
        .post("/api/v1/articles/track")
        .set("User-Agent", DESKTOP_CHROME_UA)
        .send({
          articleId,
          eventType: "view",
          metadata: { hugeJunkPayload: "x".repeat(500) },
        });
      expect(badMetaRes.status).toBe(400);

      // Filters bot UA
      const botTrackRes = await request(app)
        .post("/api/v1/articles/track")
        .set("User-Agent", "curl/8.0.1")
        .send({ articleId, eventType: "view" });
      expect(botTrackRes.status).toBe(200);
      expect(botTrackRes.body.data.filtered).toBe(true);

      // Valid like stores ipHash (not raw IP) and updates likedByMe on GET /articles/:id
      const likeRes = await request(app)
        .post("/api/v1/articles/track")
        .set("Authorization", `Bearer ${tokens.userToken}`)
        .set("User-Agent", DESKTOP_CHROME_UA)
        .send({ articleId, eventType: "like", sessionId: "sess-user-0001" });
      expect(likeRes.status).toBe(201);

      const trackedDoc = await ArticleTracking.findOne({ articleId, eventType: "like" }).lean();
      expect(trackedDoc.ipHash).toHaveLength(32);
      expect(trackedDoc.ipAddress).toBeUndefined();

      const detailRes = await request(app)
        .get(`/api/v1/articles/${articleId}`)
        .set("Authorization", `Bearer ${tokens.userToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.likedByMe).toBe(true);
    });
  });
});
