import Ad from "../server/models/ad.model.js";
import AdPlacement from "../server/models/adPlacement.model.js";
import Advertiser from "../server/models/advertiser.model.js";
import Article from "../server/models/article.model.js";
import Category from "../server/models/category.model.js";
import Role from "../server/models/role.model.js";
import User from "../server/models/user.model.js";
import { seedDatabase } from "../server/seeds/seed.js";
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from "./setup.js";

describe("Database Seed Script — Idempotency & Data Integrity", () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it("seeds all 4 roles, 12 users, 3 categories, 10 articles, 3 advertisers, all 5 placements + custom placements, and active ads idempotently", async () => {
    const silentLogger = { info: () => {}, warn: () => {}, error: () => {} };

    // Pre-existing custom placement should ALSO automatically receive a seeded active ad
    const customPlacement = await AdPlacement.create({
      name: "Custom Sticky Footer",
      location: "footer",
      dimensions: "970x90",
      type: "banner",
    });

    const firstRun = await seedDatabase({ logger: silentLogger });
    expect(firstRun.usersTotal).toBe(12);
    expect(firstRun.adminsTotal).toBe(1);
    expect(firstRun.editorsTotal).toBe(1);
    expect(firstRun.authorsTotal).toBe(5);
    expect(firstRun.regularUsersTotal).toBe(5);
    expect(firstRun.usersCreated).toBe(12);
    expect(firstRun.categoriesTotal).toBe(3);
    expect(firstRun.categoriesCreated).toBe(3);
    expect(firstRun.articlesTotal).toBe(10);
    expect(firstRun.articlesCreated).toBe(10);
    expect(firstRun.advertisersTotal).toBe(3);
    expect(firstRun.advertisersCreated).toBe(3);
    expect(firstRun.adPlacementsTotal).toBe(6); // 5 standard + 1 custom
    expect(firstRun.adPlacementsCreated).toBe(5);
    expect(firstRun.adsTotal).toBe(7); // 6 standard + 1 for custom placement
    expect(firstRun.adsCreated).toBe(7);
    expect(await Article.countDocuments()).toBe(10);

    // Every single AdPlacement in DB must have at least one Ad referencing it
    const allPlacements = await AdPlacement.find().lean();
    for (const p of allPlacements) {
      expect(await Ad.countDocuments({ adPlacementId: p._id })).toBeGreaterThanOrEqual(1);
    }
    expect(await Ad.countDocuments({ adPlacementId: customPlacement._id })).toBe(1);

    // All 5 enum placement slots have an active ad
    for (const slot of ["header", "sidebar", "footer", "article", "popup"]) {
      expect(await Ad.countDocuments({ placement: slot, status: "active" })).toBeGreaterThanOrEqual(
        1
      );
    }

    const [adminRole, editorRole, authorRole, userRole] = await Promise.all([
      Role.findOne({ slug: "admin" }).lean(),
      Role.findOne({ slug: "editor" }).lean(),
      Role.findOne({ slug: "author" }).lean(),
      Role.findOne({ slug: "user" }).lean(),
    ]);
    expect(await User.countDocuments({ roleId: adminRole._id })).toBe(1);
    expect(await User.countDocuments({ roleId: editorRole._id })).toBe(1);
    expect(await User.countDocuments({ roleId: authorRole._id })).toBe(5);
    expect(await User.countDocuments({ roleId: userRole._id })).toBe(5);

    const authors = await User.find({ roleId: authorRole._id }).lean();
    expect(authors.every((a) => a.totalArticle === 2)).toBe(true);

    const categories = await Category.find().lean();
    const categoryTotalSum = categories.reduce((sum, cat) => sum + cat.totalArticle, 0);
    expect(categoryTotalSum).toBe(10);

    // Second run must be 100% idempotent (zero duplicates created)
    const secondRun = await seedDatabase({ logger: silentLogger });
    expect(secondRun.usersCreated).toBe(0);
    expect(secondRun.categoriesCreated).toBe(0);
    expect(secondRun.articlesCreated).toBe(0);
    expect(secondRun.advertisersCreated).toBe(0);
    expect(secondRun.adPlacementsCreated).toBe(0);
    expect(secondRun.adsCreated).toBe(0);
    expect(await Advertiser.countDocuments()).toBe(3);
    expect(await AdPlacement.countDocuments()).toBe(6);
    expect(await Ad.countDocuments()).toBe(7);
  });
});
