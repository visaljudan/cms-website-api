import bcryptjs from "bcryptjs";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { getEnv } from "../config/env.js";
import Ad from "../models/ad.model.js";
import AdPlacement from "../models/adPlacement.model.js";
import Advertiser from "../models/advertiser.model.js";
import Article from "../models/article.model.js";
import Category from "../models/category.model.js";
import Counter from "../models/counter.model.js";
import Role from "../models/role.model.js";
import User from "../models/user.model.js";
import Logger from "../utils/logger.js";

dotenv.config();

export const SEED_PASSWORD = "Password123!";

const BASE_ROLES = [
  {
    name: "Admin",
    slug: "admin",
    description: "Full system access across all editorial and platform settings.",
    isSystem: true,
    status: "active",
    permissions: [
      { resource: "roles", actions: ["create", "read", "update", "delete"] },
      { resource: "users", actions: ["create", "read", "update", "delete"] },
      { resource: "categories", actions: ["create", "read", "update", "delete"] },
      { resource: "articles", actions: ["create", "read", "update", "delete"] },
      { resource: "comments", actions: ["create", "read", "update", "delete"] },
      { resource: "advertisers", actions: ["create", "read", "update", "delete"] },
      { resource: "ads", actions: ["create", "read", "update", "delete"] },
      { resource: "adPlacements", actions: ["create", "read", "update", "delete"] },
      { resource: "contacts", actions: ["create", "read", "update", "delete"] },
      { resource: "analytics", actions: ["read"] },
    ],
  },
  {
    name: "Editor",
    slug: "editor",
    description: "Manage editorial categories, articles, and reader comments.",
    isSystem: true,
    status: "active",
    permissions: [
      { resource: "categories", actions: ["create", "read", "update"] },
      { resource: "articles", actions: ["create", "read", "update", "delete"] },
      { resource: "comments", actions: ["create", "read", "update", "delete"] },
      { resource: "analytics", actions: ["read"] },
    ],
  },
  {
    name: "Author",
    slug: "author",
    description: "Write, publish, and manage authored articles and discussions.",
    isSystem: true,
    status: "active",
    permissions: [
      { resource: "articles", actions: ["create", "read", "update", "delete"] },
      { resource: "comments", actions: ["create", "read", "update", "delete"] },
    ],
  },
  {
    name: "User",
    slug: "user",
    description: "Standard reader account with bookmarking, likes, and comments.",
    isSystem: true,
    status: "active",
    permissions: [{ resource: "comments", actions: ["create", "read", "update", "delete"] }],
  },
];

// 12 Users total: 1 Admin + 1 Editor + 5 Authors + 5 Regular Users (all roles covered)
const SEED_USERS = [
  // 1 Admin
  {
    name: "System Admin",
    username: "cms.admin",
    email: "admin@cms-seed.dev",
    roleSlug: "admin",
    avatar:
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=320&q=80",
    bio: "Platform administrator managing roles, users, editorial settings, and advertising operations.",
  },
  // 1 Editor
  {
    name: "Clara Hayes",
    username: "cms.editor",
    email: "editor@cms-seed.dev",
    roleSlug: "editor",
    avatar:
      "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=320&q=80",
    bio: "Managing editor reviewing submissions, curating categories, and moderating reader discussions.",
  },
  // 5 Authors
  {
    name: "Elena Vance",
    username: "elena.vance",
    email: "elena.vance@cms-seed.dev",
    roleSlug: "author",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=320&q=80",
    bio: "Principal backend engineer writing about resilient APIs, distributed systems, and Node.js architecture.",
  },
  {
    name: "Marcus Chen",
    username: "marcus.chen",
    email: "marcus.chen@cms-seed.dev",
    roleSlug: "author",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=320&q=80",
    bio: "Staff product designer focused on calm SaaS interfaces, typography, and accessible design systems.",
  },
  {
    name: "Sophia Patel",
    username: "sophia.patel",
    email: "sophia.patel@cms-seed.dev",
    roleSlug: "author",
    avatar:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=320&q=80",
    bio: "Cloud architect and technical editor exploring practical AI workflows and database performance.",
  },
  {
    name: "Liam O'Connor",
    username: "liam.oconnor",
    email: "liam.oconnor@cms-seed.dev",
    roleSlug: "author",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&q=80",
    bio: "Technology strategist covering SaaS metrics, engineering leadership, and media monetization.",
  },
  {
    name: "Maya Lin",
    username: "maya.lin",
    email: "maya.lin@cms-seed.dev",
    roleSlug: "author",
    avatar:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=320&q=80",
    bio: "Frontend engineer passionate about React rendering performance, CSS architecture, and web vitals.",
  },
  // 5 Regular Users
  {
    name: "Noah Brooks",
    username: "noah.brooks",
    email: "noah.brooks@cms-seed.dev",
    roleSlug: "user",
    avatar:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=320&q=80",
    bio: "Full-stack developer and avid reader of software architecture deep dives.",
  },
  {
    name: "Ava Martinez",
    username: "ava.martinez",
    email: "ava.martinez@cms-seed.dev",
    roleSlug: "user",
    avatar:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=320&q=80",
    bio: "Product manager bookmarking essays on UX craft and SaaS strategy.",
  },
  {
    name: "Ethan Kim",
    username: "ethan.kim",
    email: "ethan.kim@cms-seed.dev",
    roleSlug: "user",
    avatar:
      "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=320&q=80",
    bio: "Startup founder following engineering culture and cloud tooling trends.",
  },
  {
    name: "Chloe Bennett",
    username: "chloe.bennett",
    email: "chloe.bennett@cms-seed.dev",
    roleSlug: "user",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=320&q=80",
    bio: "Visual designer interested in typography, editorial layouts, and minimalist interfaces.",
  },
  {
    name: "Lucas Rivera",
    username: "lucas.rivera",
    email: "lucas.rivera@cms-seed.dev",
    roleSlug: "user",
    avatar:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=320&q=80",
    bio: "DevOps specialist keeping up with security hardening and modern APIs.",
  },
];

// 3 Categories
const SEED_CATEGORIES = [
  {
    name: "Technology",
    slug: "technology",
    description:
      "Deep dives into web architecture, backend reliability, databases, and developer tooling.",
    image:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
    status: "active",
  },
  {
    name: "Design & UX",
    slug: "design-ux",
    description:
      "Interface craft, editorial typography, design tokens, and human-centered product workflows.",
    image:
      "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1200&q=80",
    status: "active",
  },
  {
    name: "Business & Strategy",
    slug: "business-strategy",
    description:
      "Insights on SaaS economics, engineering leadership, publishing growth, and team execution.",
    image:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80",
    status: "active",
  },
];

// 10 Published Articles (distributed across the 5 Authors & 3 Categories)
const SEED_ARTICLES = [
  {
    title: "Designing Resilient REST APIs with Layered Architecture",
    authorEmail: "elena.vance@cms-seed.dev",
    categorySlug: "technology",
    excerpt:
      "How separating validation, domain services, and DTO mappers keeps Express backends fast, testable, and secure as teams scale.",
    tags: ["backend", "nodejs", "architecture"],
    thumbnail:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80",
    views: 1420,
    likes: 118,
    shares: 42,
    isFeatured: true,
    daysAgo: 2,
    content: `<h2>Why Thin Controllers Matter</h2>
<p>When business rules, request parsing, and database queries live in the same controller function, every feature change becomes risky. A clean layered pipeline keeps each responsibility isolated and straightforward to test.</p>
<blockquote>Great backend architecture makes the safe path the easiest path for every contributor.</blockquote>
<h3>Core Request Pipeline</h3>
<ul>
  <li>Validate every request boundary with strict schemas before touching the database.</li>
  <li>Keep domain invariants and transactions inside dedicated service modules.</li>
  <li>Project outbound responses through pure DTO mappers so internal fields never leak.</li>
</ul>
<p>By standardizing error classes and response envelopes across every route, frontend clients can handle retries, authentication refresh, and validation errors predictably.</p>`,
  },
  {
    title: "Crafting Calm SaaS Dashboards Inspired by Modern Newsrooms",
    authorEmail: "marcus.chen@cms-seed.dev",
    categorySlug: "design-ux",
    excerpt:
      "Replace visual noise and heavy drop shadows with hairline borders, restrained accent color, and clear typographic hierarchy.",
    tags: ["design-systems", "ui", "typography"],
    thumbnail:
      "https://images.unsplash.com/photo-1545235617-9465d2a55698?auto=format&fit=crop&w=1200&q=80",
    views: 1185,
    likes: 96,
    shares: 35,
    isFeatured: true,
    daysAgo: 4,
    content: `<h2>Clarity Beats Decoration</h2>
<p>Modern workspace software succeeds when operators can scan dense tables, filter records, and edit content without visual fatigue. Neutral canvas tones paired with crisp white surfaces establish effortless hierarchy.</p>
<h3>Three Practical Design Rules</h3>
<ul>
  <li>Reserve your primary brand color for primary actions and active navigation states.</li>
  <li>Use semantic soft pills for status badges instead of saturated full-width bars.</li>
  <li>Maintain consistent measure and generous whitespace across forms and modals.</li>
</ul>
<p>When every page shares the same spacing scale and input tokens, users learn the interface once and move effortlessly across the entire product.</p>`,
  },
  {
    title: "Zero-Downtime MongoDB Indexing Strategies for High-Read CMS Platforms",
    authorEmail: "sophia.patel@cms-seed.dev",
    categorySlug: "technology",
    excerpt:
      "Practical patterns for compound indexes, lean projections, and pagination limits that prevent full collection scans.",
    tags: ["mongodb", "databases", "performance"],
    thumbnail:
      "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
    views: 980,
    likes: 84,
    shares: 29,
    isFeatured: true,
    daysAgo: 6,
    content: `<h2>Index for Your Real Query Patterns</h2>
<p>Public editorial sites are overwhelmingly read-heavy. Filtering published articles by category and sorting by publish date without a matching compound index forces MongoDB to scan thousands of documents unnecessarily.</p>
<pre><code>articleSchema.index({ categoryId: 1, status: 1, createdAt: -1 });</code></pre>
<p>Combine selective compound indexes with clamped pagination limits and <code>.lean()</code> projections to cut memory usage and keep p95 latency consistently low.</p>`,
  },
  {
    title: "The Economics of Independent Digital Publishing in 2026",
    authorEmail: "liam.oconnor@cms-seed.dev",
    categorySlug: "business-strategy",
    excerpt:
      "How focused publications combine high-trust editorial content, native sponsorships, and reader retention to build durable revenue.",
    tags: ["publishing", "strategy", "monetization"],
    thumbnail:
      "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80",
    views: 874,
    likes: 61,
    shares: 24,
    isFeatured: false,
    daysAgo: 8,
    content: `<h2>Trust Is the Highest-Leverage Asset</h2>
<p>Readers quickly abandon cluttered sites overloaded with intrusive popups. Publications that respect reader attention with clean layouts and clearly labeled sponsored slots earn higher click-through rates and stronger partner renewals.</p>
<ul>
  <li>Measure genuine engagement through scroll-verified views and bookmarks.</li>
  <li>Limit ad slots per viewport to preserve reading flow.</li>
  <li>Invest in recurring author voices that build direct habitual traffic.</li>
</ul>`,
  },
  {
    title: "Eliminating Waterfall Fetches in React Apps with TanStack Query",
    authorEmail: "maya.lin@cms-seed.dev",
    categorySlug: "technology",
    excerpt:
      "Replace brittle useEffect data hooks with declarative caching, request deduplication, and real-time Socket.IO cache invalidation.",
    tags: ["react", "tanstack-query", "frontend"],
    thumbnail:
      "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=1200&q=80",
    views: 1310,
    likes: 109,
    shares: 51,
    isFeatured: false,
    daysAgo: 10,
    content: `<h2>Server State Is Not UI State</h2>
<p>Manually managing loading flags, abort controllers, and pagination caches inside custom hooks creates subtle race conditions. TanStack Query treats server data as a synchronized cache with built-in request cancellation and background revalidation.</p>
<p>Pairing query keys with a single Socket.IO invalidation bridge ensures live updates propagate cleanly without duplicate list items or stale totals.</p>`,
  },
  {
    title: "Editorial Typography: Setting Optimal Reading Measure on the Web",
    authorEmail: "marcus.chen@cms-seed.dev",
    categorySlug: "design-ux",
    excerpt:
      "Why constraining article bodies to 60–75 characters per line dramatically improves comprehension and reading comfort.",
    tags: ["typography", "editorial", "css"],
    thumbnail:
      "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=80",
    views: 742,
    likes: 58,
    shares: 19,
    isFeatured: false,
    daysAgo: 12,
    content: `<h2>Rhythm, Line Height, and Focus</h2>
<p>Long horizontal lines force the reader's eye to work harder on every return sweep. Constraining long-form articles to <code>max-w-3xl</code> with generous <code>1.75–1.85</code> line height turns any browser tab into a calm reading room.</p>
<blockquote>Typography is the voice of an editorial product before a single word is processed consciously.</blockquote>
<p>Pair a crisp display family for tight headlines with a highly legible sans-serif body face for effortless scanning across mobile and desktop screens.</p>`,
  },
  {
    title: "Token Rotation and Replay Detection for Modern JWT Authentication",
    authorEmail: "elena.vance@cms-seed.dev",
    categorySlug: "technology",
    excerpt:
      "Implementing short-lived access tokens alongside hashed refresh token families to neutralize stolen session credentials.",
    tags: ["security", "auth", "jwt"],
    thumbnail:
      "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&q=80",
    views: 1095,
    likes: 92,
    shares: 38,
    isFeatured: false,
    daysAgo: 15,
    content: `<h2>Short-Lived Access, Rotating Refresh</h2>
<p>Long-lived bearer tokens cannot be revoked cleanly if compromised. By keeping access tokens short-lived and storing SHA-256 hashes of rotating refresh tokens grouped by session family, servers can detect replay attempts immediately.</p>
<ul>
  <li>Never store raw refresh tokens in the database — hash them before persistence.</li>
  <li>Revoke the entire token family if a previously rotated token is replayed.</li>
  <li>Coordinate single-flight refresh requests in the browser interceptor to avoid race logouts.</li>
</ul>`,
  },
  {
    title: "Building High-Trust Engineering Teams Around Written RFCs",
    authorEmail: "liam.oconnor@cms-seed.dev",
    categorySlug: "business-strategy",
    excerpt:
      "How lightweight architectural proposals reduce meeting overload, surface edge cases early, and create lasting institutional memory.",
    tags: ["leadership", "engineering-culture", "process"],
    thumbnail:
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
    views: 689,
    likes: 47,
    shares: 16,
    isFeatured: false,
    daysAgo: 18,
    content: `<h2>Write First, Align Faster</h2>
<p>Verbal consensus fades within days. Short, structured written proposals force clear thinking about tradeoffs, security boundaries, and rollback plans before a single line of production code ships.</p>
<p>Keep RFCs concise — one to two pages covering context, proposed architecture, alternatives considered, and a concrete verification checklist.</p>`,
  },
  {
    title: "Route-Level Code Splitting: Cutting Initial Vite Bundles in Half",
    authorEmail: "maya.lin@cms-seed.dev",
    categorySlug: "design-ux",
    excerpt:
      "Isolating heavy rich-text editors and admin tooling into lazy chunks so readers get near-instant homepage loads.",
    tags: ["vite", "performance", "ux"],
    thumbnail:
      "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=1200&q=80",
    views: 812,
    likes: 73,
    shares: 27,
    isFeatured: false,
    daysAgo: 21,
    content: `<h2>Ship Readers Only What They Need</h2>
<p>Public visitors reading an article should never download a rich-text editor, image resizer, or admin table suite. Combining <code>React.lazy</code> route boundaries with Vite <code>manualChunks</code> isolates heavy dependencies completely.</p>
<p>The result is faster Time to Interactive on mobile connections and snappier navigation across every public route.</p>`,
  },
  {
    title: "From Side Project to Multi-Author Editorial Platform: Scaling Operations",
    authorEmail: "sophia.patel@cms-seed.dev",
    categorySlug: "business-strategy",
    excerpt:
      "Role-based access control, draft review workflows, and analytics pipelines that let small editorial teams punch above their weight.",
    tags: ["operations", "rbac", "cms"],
    thumbnail:
      "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
    views: 635,
    likes: 52,
    shares: 18,
    isFeatured: false,
    daysAgo: 24,
    content: `<h2>Clear Roles Unlock Publishing Velocity</h2>
<p>As a publication grows from a solo founder to a team of contributing writers and editors, clear RBAC permissions prevent accidental edits while empowering authors to draft and polish stories independently.</p>
<ul>
  <li>Give authors focused workspace access to their articles without exposing system settings.</li>
  <li>Use structured draft, published, and archived states to keep public feeds spotless.</li>
  <li>Track article performance over time to guide future editorial commissioning.</li>
</ul>`,
  },
];

// 3 Advertisers
const SEED_ADVERTISERS = [
  {
    name: "Apex Cloud Systems",
    email: "partners@apexcloud.dev",
    company: "Apex Cloud Inc.",
    website: "https://apexcloud.example.com",
    phone: "+1-415-555-0142",
  },
  {
    name: "Linear Studio Tools",
    email: "growth@linearstudio.dev",
    company: "Linear Studio Labs",
    website: "https://linearstudio.example.com",
    phone: "+1-212-555-0198",
  },
  {
    name: "Veloce Analytics",
    email: "ads@veloce.dev",
    company: "Veloce Data Corp.",
    website: "https://veloce.example.com",
    phone: "+1-650-555-0174",
  },
];

// 5 Ad Placements covering all Ad.placement enum slots (header, sidebar, article, footer, popup)
const SEED_AD_PLACEMENTS = [
  {
    name: "Homepage Header Banner",
    location: "header",
    dimensions: "1200x180",
    type: "banner",
  },
  {
    name: "Article Sidebar Card",
    location: "sidebar",
    dimensions: "360x280",
    type: "sidebar",
  },
  {
    name: "In-Article Native Banner",
    location: "article",
    dimensions: "800x200",
    type: "inline",
  },
  {
    name: "Homepage Footer Banner",
    location: "footer",
    dimensions: "1200x180",
    type: "banner",
  },
  {
    name: "Site Promo Popup",
    location: "popup",
    dimensions: "600x400",
    type: "popup",
  },
];

// 6 Ad Campaigns (5 active across all 5 placement slots + 1 paused)
const SEED_ADS = [
  {
    title: "Ship Node.js APIs 3x Faster with Apex Cloud",
    advertiserEmail: "partners@apexcloud.dev",
    placementName: "Homepage Header Banner",
    description: "Managed MongoDB, Redis, and zero-downtime edge deployments for modern teams.",
    image:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1400&q=80",
    targetUrl: "https://apexcloud.example.com/nodejs",
    type: "banner",
    placement: "header",
    status: "active",
    budget: 4500,
    impressions: 18420,
    clicks: 612,
  },
  {
    title: "Design Systems Made Effortless — Linear Studio",
    advertiserEmail: "growth@linearstudio.dev",
    placementName: "Article Sidebar Card",
    description: "Build calm, consistent SaaS interfaces with tokenized components.",
    image:
      "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=80",
    targetUrl: "https://linearstudio.example.com/tokens",
    type: "native",
    placement: "sidebar",
    status: "active",
    budget: 2800,
    impressions: 12350,
    clicks: 428,
  },
  {
    title: "Real-Time Editorial Analytics by Veloce",
    advertiserEmail: "ads@veloce.dev",
    placementName: "In-Article Native Banner",
    description: "Track scroll depth, reader retention, and sponsor ROI without heavy scripts.",
    image:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80",
    targetUrl: "https://veloce.example.com/editorial",
    type: "native",
    placement: "article",
    status: "active",
    budget: 3200,
    impressions: 14900,
    clicks: 515,
  },
  {
    title: "Scale MongoDB Workloads Without Downtime",
    advertiserEmail: "partners@apexcloud.dev",
    placementName: "Homepage Footer Banner",
    description: "Automated indexing insights and multi-region clusters built for publishers.",
    image:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80",
    targetUrl: "https://apexcloud.example.com/mongodb",
    type: "banner",
    placement: "footer",
    status: "active",
    budget: 2200,
    impressions: 9840,
    clicks: 294,
  },
  {
    title: "Subscribe to the Weekly Engineering Digest",
    advertiserEmail: "growth@linearstudio.dev",
    placementName: "Site Promo Popup",
    description: "Curated architecture guides, design tokens, and product craft delivered weekly.",
    image:
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
    targetUrl: "https://linearstudio.example.com/digest",
    type: "popup",
    placement: "popup",
    status: "active",
    budget: 1900,
    impressions: 7640,
    clicks: 312,
  },
  {
    title: "Cloud Security Benchmark Report",
    advertiserEmail: "ads@veloce.dev",
    placementName: "Article Sidebar Card",
    description: "Annual benchmark on API authentication, rate limiting, and RBAC adoption.",
    image:
      "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1000&q=80",
    targetUrl: "https://veloce.example.com/security-report",
    type: "banner",
    placement: "sidebar",
    status: "paused",
    budget: 1500,
    impressions: 4210,
    clicks: 138,
  },
];

const VALID_AD_PLACEMENTS = new Set(["header", "sidebar", "footer", "article", "popup"]);

const inferPlacementSlot = (placementDoc) => {
  const loc = String(placementDoc?.location || "").toLowerCase();
  const name = String(placementDoc?.name || "").toLowerCase();
  const type = String(placementDoc?.type || "").toLowerCase();
  for (const slot of VALID_AD_PLACEMENTS) {
    if (loc.includes(slot) || name.includes(slot)) return slot;
  }
  if (type === "sidebar") return "sidebar";
  if (type === "popup") return "popup";
  if (type === "inline") return "article";
  return "header";
};

const inferAdType = (placementDoc) => {
  const type = String(placementDoc?.type || "").toLowerCase();
  if (type === "popup") return "popup";
  if (type === "inline") return "native";
  return "banner";
};

export const seedDatabase = async ({ logger = Logger } = {}) => {
  // 1. Ensure system roles exist (admin, editor, author, user)
  const rolesBySlug = {};
  for (const roleDef of BASE_ROLES) {
    const role = await Role.findOneAndUpdate(
      { slug: roleDef.slug },
      {
        $setOnInsert: {
          name: roleDef.name,
          slug: roleDef.slug,
          description: roleDef.description,
          permissions: roleDef.permissions,
          isSystem: roleDef.isSystem,
          status: roleDef.status,
        },
      },
      { upsert: true, new: true }
    );
    rolesBySlug[role.slug] = role;
  }

  // 2. Seed 10 Users (5 Authors + 5 Regular Users) idempotently by email
  const hashedPassword = await bcryptjs.hash(SEED_PASSWORD, 10);
  const usersByEmail = {};
  let usersCreated = 0;

  for (const userDef of SEED_USERS) {
    const role = rolesBySlug[userDef.roleSlug];
    let user = await User.findOne({ email: userDef.email });
    if (!user) {
      user = await User.create({
        name: userDef.name,
        username: userDef.username,
        email: userDef.email,
        password: hashedPassword,
        avatar: userDef.avatar,
        bio: userDef.bio,
        roleId: role._id,
        status: "active",
      });
      usersCreated += 1;
    }
    usersByEmail[user.email] = user;
  }

  // 3. Seed 3 Categories idempotently by slug
  const categoriesBySlug = {};
  let categoriesCreated = 0;

  for (const catDef of SEED_CATEGORIES) {
    let category = await Category.findOne({ slug: catDef.slug });
    if (!category) {
      category = await Category.create(catDef);
      categoriesCreated += 1;
    }
    categoriesBySlug[category.slug] = category;
  }

  // 4. Seed 10 Articles idempotently by title, using atomic Counter for articleId
  const latestArticle = await Article.findOne().sort({ articleId: -1 }).select("articleId").lean();
  let minSeed = latestArticle?.articleId || 0;
  let articlesCreated = 0;
  const seededArticles = [];

  for (const artDef of SEED_ARTICLES) {
    let article = await Article.findOne({ title: artDef.title });
    if (!article) {
      const nextId = await Counter.getNextSequence("articleId", minSeed);
      minSeed = Math.max(minSeed, nextId);
      const publishedAt = new Date(Date.now() - artDef.daysAgo * 24 * 60 * 60 * 1000);

      article = await Article.create({
        articleId: nextId,
        userId: usersByEmail[artDef.authorEmail]._id,
        categoryId: categoriesBySlug[artDef.categorySlug]._id,
        title: artDef.title,
        content: artDef.content,
        excerpt: artDef.excerpt,
        tags: artDef.tags,
        thumbnail: artDef.thumbnail,
        views: artDef.views,
        likes: artDef.likes,
        shares: artDef.shares,
        status: "published",
        isFeatured: artDef.isFeatured,
        publishedAt,
        createdAt: publishedAt,
      });
      articlesCreated += 1;
    }
    seededArticles.push(article);
  }

  // 5. Sync exact totalArticle counters for all seeded users & categories
  const seededUserIds = Object.values(usersByEmail).map((u) => u._id);
  const seededCategoryIds = Object.values(categoriesBySlug).map((c) => c._id);

  const [userCounts, categoryCounts] = await Promise.all([
    Article.aggregate([
      { $match: { userId: { $in: seededUserIds } } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
    ]),
    Article.aggregate([
      { $match: { categoryId: { $in: seededCategoryIds } } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]),
  ]);

  const userCountMap = new Map(userCounts.map((row) => [row._id.toString(), row.count]));
  const categoryCountMap = new Map(categoryCounts.map((row) => [row._id.toString(), row.count]));

  await Promise.all([
    ...seededUserIds.map((id) =>
      User.findByIdAndUpdate(id, { totalArticle: userCountMap.get(id.toString()) || 0 })
    ),
    ...seededCategoryIds.map((id) =>
      Category.findByIdAndUpdate(id, { totalArticle: categoryCountMap.get(id.toString()) || 0 })
    ),
  ]);

  // 6. Seed 3 Advertisers idempotently by email
  const advertisersByEmail = {};
  let advertisersCreated = 0;

  for (const advDef of SEED_ADVERTISERS) {
    let advertiser = await Advertiser.findOne({ email: advDef.email });
    if (!advertiser) {
      advertiser = await Advertiser.create(advDef);
      advertisersCreated += 1;
    }
    advertisersByEmail[advertiser.email] = advertiser;
  }

  // 7. Seed all 5 standard Ad Placements idempotently by name
  const placementsByName = {};
  let adPlacementsCreated = 0;

  for (const placeDef of SEED_AD_PLACEMENTS) {
    let placement = await AdPlacement.findOne({ name: placeDef.name });
    if (!placement) {
      placement = await AdPlacement.create(placeDef);
      adPlacementsCreated += 1;
    }
    placementsByName[placement.name] = placement;
  }

  // 8. Seed Ads across all 5 standard placements + ensure EVERY AdPlacement in DB has an active Ad
  const now = Date.now();
  const startDate = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const endDate = new Date(now + 90 * 24 * 60 * 60 * 1000);
  let adsCreated = 0;
  const seededAds = [];

  for (const adDef of SEED_ADS) {
    let ad = await Ad.findOne({ title: adDef.title });
    if (!ad) {
      ad = await Ad.create({
        advertiserId: advertisersByEmail[adDef.advertiserEmail]._id,
        adPlacementId: placementsByName[adDef.placementName]._id,
        title: adDef.title,
        description: adDef.description,
        image: adDef.image,
        targetUrl: adDef.targetUrl,
        type: adDef.type,
        placement: adDef.placement,
        status: adDef.status,
        startDate,
        endDate,
        budget: adDef.budget,
        impressions: adDef.impressions,
        clicks: adDef.clicks,
      });
      adsCreated += 1;
    }
    seededAds.push(ad);
  }

  // Ensure any pre-existing custom AdPlacements in the database also have at least one active Ad
  const allPlacements = await AdPlacement.find().lean();
  const advertiserList = Object.values(advertisersByEmail);
  const fallbackImages = [
    "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1400&q=80",
    "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=80",
  ];

  for (let idx = 0; idx < allPlacements.length; idx += 1) {
    const placementDoc = allPlacements[idx];
    const hasAd = await Ad.exists({ adPlacementId: placementDoc._id });
    if (!hasAd) {
      const adv = advertiserList[idx % advertiserList.length];
      const slot = inferPlacementSlot(placementDoc);
      const created = await Ad.create({
        advertiserId: adv._id,
        adPlacementId: placementDoc._id,
        title: `${adv.name} — ${placementDoc.name}`,
        description: `Sponsored placement for ${placementDoc.name} (${placementDoc.dimensions}).`,
        image: fallbackImages[idx % fallbackImages.length],
        targetUrl: adv.website || "https://apexcloud.example.com",
        type: inferAdType(placementDoc),
        placement: slot,
        status: "active",
        startDate,
        endDate,
        budget: 2500,
        impressions: 5400,
        clicks: 185,
      });
      seededAds.push(created);
      adsCreated += 1;
    }
  }

  const totalDbPlacements = allPlacements.length;
  const totalDbAds = await Ad.countDocuments();

  const summary = {
    rolesEnsured: Object.keys(rolesBySlug).length,
    usersTotal: Object.keys(usersByEmail).length,
    adminsTotal: SEED_USERS.filter((u) => u.roleSlug === "admin").length,
    editorsTotal: SEED_USERS.filter((u) => u.roleSlug === "editor").length,
    authorsTotal: SEED_USERS.filter((u) => u.roleSlug === "author").length,
    regularUsersTotal: SEED_USERS.filter((u) => u.roleSlug === "user").length,
    usersCreated,
    categoriesTotal: Object.keys(categoriesBySlug).length,
    categoriesCreated,
    articlesTotal: seededArticles.length,
    articlesCreated,
    advertisersTotal: Object.keys(advertisersByEmail).length,
    advertisersCreated,
    adPlacementsTotal: totalDbPlacements,
    adPlacementsCreated,
    adsTotal: totalDbAds,
    adsCreated,
    defaultPassword: SEED_PASSWORD,
  };

  logger?.info?.("Database seed completed", summary);
  return summary;
};

const runCli = async () => {
  const env = getEnv();
  await connectDatabase(env.mongoUri);
  try {
    const summary = await seedDatabase();
    Logger.info("Seed summary", summary);
  } finally {
    await disconnectDatabase();
  }
};

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  runCli().catch((err) => {
    Logger.error("Database seed failed", { error: err.message, stack: err.stack });
    process.exit(1);
  });
}
