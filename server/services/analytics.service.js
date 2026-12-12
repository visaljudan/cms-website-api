import { BadRequestError } from "../core/errors.js";
import AnalyticsDailyRollup from "../models/analyticsDailyRollup.model.js";
import AnalyticsEvent from "../models/analyticsEvent.model.js";
import AnalyticsSession from "../models/analyticsSession.model.js";
import {
  classifyTrafficSource,
  extractReferrerDomain,
  getAnalyticsRetentionSeconds,
  hashIpAddress,
  isBotUserAgent,
  normalizePath,
  parseUserAgent,
  sanitizeMetadata,
  toUtcDateKey,
} from "../utils/analytics.util.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_PAGE_DURATION_MS = 30 * 60 * 1000; // 30 min max per page visit
const RAPID_VIEW_DEDUP_MS = 2000; // 2s same-session same-path StrictMode guard
const ENGAGED_DURATION_THRESHOLD_MS = 10_000;

const PRESET_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "365d": 365,
};

const isAdminPath = (path) => path === "/admin" || path.startsWith("/admin/");

const roundPercent = (part, total) => {
  if (!total || total <= 0) return 0;
  return Number(((part / total) * 100).toFixed(1));
};

const computeDeltaPercent = (current, previous) => {
  if (!previous) {
    return current > 0 ? 100 : 0;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
};

const clampOccurredAt = (input, now) => {
  if (!input) return now;
  const ts = input instanceof Date ? input.getTime() : new Date(input).getTime();
  if (!Number.isFinite(ts)) return now;
  const earliest = now.getTime() - DAY_MS;
  const latest = now.getTime() + 5 * 60 * 1000;
  return new Date(Math.min(Math.max(ts, earliest), latest));
};

export const resolveDateRange = ({ preset, startDate, endDate } = {}) => {
  const now = new Date();
  let start;
  let end;
  let activePreset = preset || "30d";

  if (startDate || endDate) {
    activePreset = "custom";
    end = endDate ? new Date(endDate) : new Date(now);
    end.setUTCHours(23, 59, 59, 999);

    if (startDate) {
      start = new Date(startDate);
      start.setUTCHours(0, 0, 0, 0);
    } else {
      start = new Date(end.getTime() - 29 * DAY_MS);
      start.setUTCHours(0, 0, 0, 0);
    }

    if (start > end) {
      throw new BadRequestError(
        "startDate must be earlier than or equal to endDate.",
        "INVALID_RANGE"
      );
    }

    const spanDays = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
    if (spanDays > 366) {
      throw new BadRequestError("Date range cannot exceed 366 days.", "RANGE_TOO_LARGE");
    }
  } else {
    const days = PRESET_DAYS[activePreset] || 30;
    end = new Date(now);
    end.setUTCHours(23, 59, 59, 999);
    start = new Date(end.getTime() - (days - 1) * DAY_MS);
    start.setUTCHours(0, 0, 0, 0);
  }

  const durationMs = end.getTime() - start.getTime() + 1;
  const previousEnd = new Date(start.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - durationMs + 1);
  const days = Math.max(1, Math.round(durationMs / DAY_MS));

  return {
    start,
    end,
    previousStart,
    previousEnd,
    days,
    preset: activePreset,
  };
};

const incrementDailyRollup = async (dateKey, incFields) => {
  if (!incFields || Object.keys(incFields).length === 0) return;
  await AnalyticsDailyRollup.updateOne({ dateKey }, { $inc: incFields }, { upsert: true });
};

/**
 * Ingests a single analytics event or a batch (up to 20) with bot filtering,
 * idempotency by eventId, session lifecycle tracking, and daily rollup updates.
 */
export const collectAnalyticsEvents = async (
  payload,
  { ipAddress = "unknown", userAgent = "", originHost = "" } = {}
) => {
  const events = Array.isArray(payload?.events) ? payload.events : [payload];

  if (isBotUserAgent(userAgent)) {
    return { accepted: 0, deduplicated: 0, filtered: events.length };
  }

  const now = new Date();
  const ipHash = hashIpAddress(ipAddress, now);
  const { deviceType, browser, os } = parseUserAgent(userAgent);

  let accepted = 0;
  let deduplicated = 0;
  let filtered = 0;

  for (const rawEvent of events) {
    if (!rawEvent) {
      filtered += 1;
      continue;
    }

    const path = normalizePath(rawEvent.path);
    if (isAdminPath(path)) {
      filtered += 1;
      continue;
    }

    const referrerPath = rawEvent.referrerPath ? normalizePath(rawEvent.referrerPath) : "";
    const occurredAt = clampOccurredAt(rawEvent.occurredAt, now);
    const dateKey = toUtcDateKey(occurredAt);

    // 1. Strict idempotency by client-generated eventId
    const existingEvent = await AnalyticsEvent.exists({ eventId: rawEvent.eventId });
    if (existingEvent) {
      deduplicated += 1;
      continue;
    }

    // 2. Rapid duplicate page_view guard (e.g., StrictMode double-fire or rapid re-click)
    if (rawEvent.type === "page_view") {
      const rapidCutoff = new Date(occurredAt.getTime() - RAPID_VIEW_DEDUP_MS);
      const rapidDup = await AnalyticsEvent.exists({
        sessionId: rawEvent.sessionId,
        type: "page_view",
        path,
        occurredAt: {
          $gte: rapidCutoff,
          $lte: new Date(occurredAt.getTime() + RAPID_VIEW_DEDUP_MS),
        },
      });
      if (rapidDup) {
        deduplicated += 1;
        continue;
      }
    }

    const safeDurationMs =
      rawEvent.type === "page_leave"
        ? Math.min(Math.max(Math.round(Number(rawEvent.durationMs) || 0), 0), MAX_PAGE_DURATION_MS)
        : 0;
    const safeScrollDepth = Math.min(
      Math.max(Math.round(Number(rawEvent.scrollDepth) || 0), 0),
      100
    );

    try {
      await AnalyticsEvent.create({
        eventId: rawEvent.eventId,
        sessionId: rawEvent.sessionId,
        visitorId: rawEvent.visitorId,
        type: rawEvent.type,
        path,
        referrerPath: isAdminPath(referrerPath) ? "" : referrerPath,
        pageTitle: String(rawEvent.pageTitle || "").slice(0, 200),
        eventName: rawEvent.type === "custom_event" ? rawEvent.eventName : "",
        durationMs: safeDurationMs,
        scrollDepth: safeScrollDepth,
        articleId: rawEvent.articleId || null,
        metadata: sanitizeMetadata(rawEvent.metadata),
        occurredAt,
      });
    } catch (err) {
      if (err?.code === 11000) {
        deduplicated += 1;
        continue;
      }
      throw err;
    }

    // 3. Upsert & update session document
    const rollupInc = {};
    let session = await AnalyticsSession.findOne({ sessionId: rawEvent.sessionId });

    if (!session) {
      const hasPriorSession =
        Boolean(rawEvent.isReturning) ||
        Boolean(
          await AnalyticsSession.exists({
            visitorId: rawEvent.visitorId,
            sessionId: { $ne: rawEvent.sessionId },
          })
        );

      const utm = {
        source: rawEvent.utm?.source || "",
        medium: rawEvent.utm?.medium || "",
        campaign: rawEvent.utm?.campaign || "",
        term: rawEvent.utm?.term || "",
        content: rawEvent.utm?.content || "",
      };
      const referrerDomain = extractReferrerDomain(rawEvent.referrer, originHost);
      const trafficSource = classifyTrafficSource({ referrerDomain, utm });

      const initialPageViews = rawEvent.type === "page_view" ? 1 : 0;
      const initialEvents = rawEvent.type === "custom_event" ? 1 : 0;
      const engaged =
        initialEvents > 0 ||
        safeDurationMs >= ENGAGED_DURATION_THRESHOLD_MS ||
        initialPageViews >= 2;

      try {
        session = await AnalyticsSession.create({
          sessionId: rawEvent.sessionId,
          visitorId: rawEvent.visitorId,
          isReturning: hasPriorSession,
          startedAt: occurredAt,
          lastActivityAt: occurredAt,
          durationMs: safeDurationMs,
          pageViewCount: initialPageViews,
          eventCount: initialEvents,
          engaged,
          isBounce: !engaged && initialPageViews <= 1,
          landingPage: path,
          exitPage: path,
          trafficSource,
          referrerDomain,
          utm,
          deviceType,
          browser,
          os,
          ipHash,
        });

        rollupInc.sessions = 1;
        rollupInc[hasPriorSession ? "returningVisitors" : "newVisitors"] = 1;
        rollupInc[`sources.${trafficSource}`] = 1;
        rollupInc[`devices.${deviceType}`] = 1;
        if (initialPageViews > 0) rollupInc.pageViews = initialPageViews;
        if (initialEvents > 0) rollupInc.customEvents = initialEvents;
        if (safeDurationMs > 0) rollupInc.totalDurationMs = safeDurationMs;
      } catch (err) {
        if (err?.code === 11000) {
          session = await AnalyticsSession.findOne({ sessionId: rawEvent.sessionId });
        } else {
          throw err;
        }
      }
    } else {
      if (rawEvent.type === "page_view") {
        session.pageViewCount += 1;
        session.exitPage = path;
        rollupInc.pageViews = 1;
      } else if (rawEvent.type === "page_leave") {
        session.durationMs += safeDurationMs;
        session.exitPage = path;
        if (safeDurationMs > 0) {
          rollupInc.totalDurationMs = safeDurationMs;
        }
      } else if (rawEvent.type === "custom_event") {
        session.eventCount += 1;
        rollupInc.customEvents = 1;
      }

      if (occurredAt > session.lastActivityAt) {
        session.lastActivityAt = occurredAt;
      }

      session.engaged =
        session.engaged ||
        session.pageViewCount >= 2 ||
        session.eventCount >= 1 ||
        session.durationMs >= ENGAGED_DURATION_THRESHOLD_MS;
      session.isBounce = !session.engaged && session.pageViewCount <= 1;

      await session.save();
    }

    await incrementDailyRollup(dateKey, rollupInc);
    accepted += 1;
  }

  return { accepted, deduplicated, filtered };
};

const aggregatePeriodSummary = async (start, end) => {
  const [sessionAgg, pageViewAgg] = await Promise.all([
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          totalSessions: { $sum: 1 },
          visitors: { $addToSet: "$visitorId" },
          returningSessions: { $sum: { $cond: ["$isReturning", 1, 0] } },
          newSessions: { $sum: { $cond: ["$isReturning", 0, 1] } },
          bouncedSessions: { $sum: { $cond: ["$isBounce", 1, 0] } },
          engagedSessions: { $sum: { $cond: ["$engaged", 1, 0] } },
          totalDurationMs: { $sum: "$durationMs" },
          totalPageViewsFromSessions: { $sum: "$pageViewCount" },
          customEvents: { $sum: "$eventCount" },
        },
      },
      {
        $project: {
          _id: 0,
          totalSessions: 1,
          uniqueVisitors: { $size: "$visitors" },
          returningSessions: 1,
          newSessions: 1,
          bouncedSessions: 1,
          engagedSessions: 1,
          totalDurationMs: 1,
          totalPageViewsFromSessions: 1,
          customEvents: 1,
        },
      },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { occurredAt: { $gte: start, $lte: end }, type: "page_view" } },
      {
        $group: {
          _id: null,
          pageViews: { $sum: 1 },
          uniquePairs: { $addToSet: { sessionId: "$sessionId", path: "$path" } },
        },
      },
      {
        $project: {
          _id: 0,
          pageViews: 1,
          uniquePageViews: { $size: "$uniquePairs" },
        },
      },
    ]),
  ]);

  const s = sessionAgg[0] || {
    totalSessions: 0,
    uniqueVisitors: 0,
    returningSessions: 0,
    newSessions: 0,
    bouncedSessions: 0,
    engagedSessions: 0,
    totalDurationMs: 0,
    totalPageViewsFromSessions: 0,
    customEvents: 0,
  };
  const pv = pageViewAgg[0] || { pageViews: 0, uniquePageViews: 0 };

  // Compute unique new vs returning visitors in range cleanly
  const visitorBreakdown = await AnalyticsSession.aggregate([
    { $match: { startedAt: { $gte: start, $lte: end } } },
    { $group: { _id: "$visitorId", anyReturning: { $max: { $cond: ["$isReturning", 1, 0] } } } },
    {
      $group: {
        _id: null,
        returningVisitors: { $sum: "$anyReturning" },
        newVisitors: { $sum: { $cond: [{ $eq: ["$anyReturning", 0] }, 1, 0] } },
      },
    },
  ]);

  const vb = visitorBreakdown[0] || { newVisitors: 0, returningVisitors: 0 };

  const totalSessions = s.totalSessions;
  const pageViews = pv.pageViews || s.totalPageViewsFromSessions;

  return {
    totalSessions,
    uniqueVisitors: s.uniqueVisitors,
    newVisitors: vb.newVisitors,
    returningVisitors: vb.returningVisitors,
    pageViews,
    uniquePageViews: pv.uniquePageViews,
    avgSessionDurationMs: totalSessions > 0 ? Math.round(s.totalDurationMs / totalSessions) : 0,
    bounceRate: roundPercent(s.bouncedSessions, totalSessions),
    engagedSessionRate: roundPercent(s.engagedSessions, totalSessions),
    pagesPerSession: totalSessions > 0 ? Number((pageViews / totalSessions).toFixed(2)) : 0,
    customEvents: s.customEvents,
  };
};

export const getAnalyticsOverview = async (query = {}) => {
  const range = resolveDateRange(query);

  const [current, previous] = await Promise.all([
    aggregatePeriodSummary(range.start, range.end),
    aggregatePeriodSummary(range.previousStart, range.previousEnd),
  ]);

  return {
    range: {
      startDate: range.start.toISOString(),
      endDate: range.end.toISOString(),
      days: range.days,
      preset: range.preset,
    },
    metrics: current,
    deltas: {
      totalSessions: computeDeltaPercent(current.totalSessions, previous.totalSessions),
      uniqueVisitors: computeDeltaPercent(current.uniqueVisitors, previous.uniqueVisitors),
      pageViews: computeDeltaPercent(current.pageViews, previous.pageViews),
      avgSessionDurationMs: computeDeltaPercent(
        current.avgSessionDurationMs,
        previous.avgSessionDurationMs
      ),
      bounceRate: Number((current.bounceRate - previous.bounceRate).toFixed(1)),
      customEvents: computeDeltaPercent(current.customEvents, previous.customEvents),
    },
  };
};

const getBucketKey = (date, granularity) => {
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");

  if (granularity === "month") {
    return `${year}-${month}`;
  }
  if (granularity === "week") {
    // ISO week start (Monday in UTC)
    const temp = new Date(Date.UTC(year, d.getUTCMonth(), d.getUTCDate()));
    const dayOfWeek = temp.getUTCDay() || 7;
    temp.setUTCDate(temp.getUTCDate() - (dayOfWeek - 1));
    return toUtcDateKey(temp);
  }
  return `${year}-${month}-${day}`;
};

const generateEmptyBuckets = (start, end, granularity) => {
  const map = new Map();
  const cursor = new Date(start);
  cursor.setUTCHours(0, 0, 0, 0);

  while (cursor <= end) {
    const key = getBucketKey(cursor, granularity);
    if (!map.has(key)) {
      map.set(key, {
        key,
        sessions: 0,
        uniqueVisitors: 0,
        pageViews: 0,
        customEvents: 0,
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return map;
};

export const getAnalyticsTrends = async (query = {}) => {
  const range = resolveDateRange(query);
  const granularity = query.granularity || "day";
  const buckets = generateEmptyBuckets(range.start, range.end, granularity);

  const retentionCutoff = new Date(Date.now() - getAnalyticsRetentionSeconds() * 1000);
  const needsRollupFallback = range.start < retentionCutoff;

  const [sessionRows, rollupRows] = await Promise.all([
    AnalyticsSession.find({
      startedAt: { $gte: range.start, $lte: range.end },
    })
      .select("startedAt visitorId pageViewCount eventCount")
      .lean(),
    needsRollupFallback
      ? AnalyticsDailyRollup.find({
          dateKey: {
            $gte: toUtcDateKey(range.start),
            $lt: toUtcDateKey(retentionCutoff),
          },
        }).lean()
      : Promise.resolve([]),
  ]);

  // Populate historical pre-retention buckets from permanent daily rollups
  for (const row of rollupRows) {
    const key = getBucketKey(new Date(`${row.dateKey}T00:00:00.000Z`), granularity);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.sessions += row.sessions || 0;
      bucket.uniqueVisitors += (row.newVisitors || 0) + (row.returningVisitors || 0);
      bucket.pageViews += row.pageViews || 0;
      bucket.customEvents += row.customEvents || 0;
    }
  }

  // Populate active raw-retention buckets with exact unique visitor sets
  const bucketVisitors = new Map();
  for (const s of sessionRows) {
    const key = getBucketKey(s.startedAt, granularity);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.sessions += 1;
    bucket.pageViews += s.pageViewCount || 0;
    bucket.customEvents += s.eventCount || 0;
    if (!bucketVisitors.has(key)) {
      bucketVisitors.set(key, new Set());
    }
    bucketVisitors.get(key).add(s.visitorId);
  }

  for (const [key, visitorSet] of bucketVisitors.entries()) {
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.uniqueVisitors += visitorSet.size;
    }
  }

  return {
    range: {
      startDate: range.start.toISOString(),
      endDate: range.end.toISOString(),
      days: range.days,
      preset: range.preset,
    },
    granularity,
    series: Array.from(buckets.values()),
  };
};

export const getAnalyticsPages = async (query = {}) => {
  const range = resolveDateRange(query);
  const limit = query.limit || 10;

  const [pageViewAgg, durationAgg, landingAgg, exitAgg, navAgg] = await Promise.all([
    AnalyticsEvent.aggregate([
      { $match: { occurredAt: { $gte: range.start, $lte: range.end }, type: "page_view" } },
      {
        $group: {
          _id: "$path",
          views: { $sum: 1 },
          uniqueSessions: { $addToSet: "$sessionId" },
        },
      },
      {
        $project: {
          _id: 0,
          path: "$_id",
          views: 1,
          uniqueViews: { $size: "$uniqueSessions" },
        },
      },
      { $sort: { views: -1 } },
      { $limit: limit },
    ]),
    AnalyticsEvent.aggregate([
      {
        $match: {
          occurredAt: { $gte: range.start, $lte: range.end },
          type: "page_leave",
          durationMs: { $gt: 0 },
        },
      },
      {
        $group: {
          _id: "$path",
          avgDurationMs: { $avg: "$durationMs" },
        },
      },
    ]),
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      {
        $group: {
          _id: "$landingPage",
          sessions: { $sum: 1 },
          bounces: { $sum: { $cond: ["$isBounce", 1, 0] } },
        },
      },
      { $sort: { sessions: -1 } },
      { $limit: limit },
    ]),
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      {
        $group: {
          _id: "$exitPage",
          exits: { $sum: 1 },
        },
      },
      { $sort: { exits: -1 } },
      { $limit: limit },
    ]),
    AnalyticsEvent.aggregate([
      {
        $match: {
          occurredAt: { $gte: range.start, $lte: range.end },
          type: "page_view",
          referrerPath: { $ne: "" },
        },
      },
      {
        $match: {
          $expr: { $ne: ["$referrerPath", "$path"] },
        },
      },
      {
        $group: {
          _id: { from: "$referrerPath", to: "$path" },
          transitions: { $sum: 1 },
        },
      },
      { $sort: { transitions: -1 } },
      { $limit: limit },
    ]),
  ]);

  const durationMap = new Map(durationAgg.map((r) => [r._id, Math.round(r.avgDurationMs || 0)]));
  const landingMap = new Map(landingAgg.map((r) => [r._id, r]));
  const exitMap = new Map(exitAgg.map((r) => [r._id, r.exits]));

  const topPages = pageViewAgg.map((row) => {
    const landing = landingMap.get(row.path);
    const exits = exitMap.get(row.path) || 0;
    return {
      path: row.path,
      views: row.views,
      uniqueViews: row.uniqueViews,
      avgDurationMs: durationMap.get(row.path) || 0,
      bounceRate: landing ? roundPercent(landing.bounces, landing.sessions) : 0,
      exits,
      exitRate: roundPercent(exits, row.uniqueViews),
    };
  });

  const landingPages = landingAgg.map((row) => ({
    path: row._id,
    sessions: row.sessions,
    bounceRate: roundPercent(row.bounces, row.sessions),
  }));

  const exitPages = exitAgg.map((row) => ({
    path: row._id,
    exits: row.exits,
  }));

  const navigationPaths = navAgg.map((row) => ({
    from: row._id.from,
    to: row._id.to,
    transitions: row.transitions,
  }));

  return {
    range: {
      startDate: range.start.toISOString(),
      endDate: range.end.toISOString(),
      days: range.days,
      preset: range.preset,
    },
    topPages,
    landingPages,
    exitPages,
    navigationPaths,
  };
};

export const getAnalyticsSources = async (query = {}) => {
  const range = resolveDateRange(query);
  const limit = query.limit || 10;

  const [sourceAgg, referrerAgg, campaignAgg] = await Promise.all([
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      {
        $group: {
          _id: "$trafficSource",
          sessions: { $sum: 1 },
          visitors: { $addToSet: "$visitorId" },
        },
      },
      {
        $project: {
          _id: 0,
          source: "$_id",
          sessions: 1,
          uniqueVisitors: { $size: "$visitors" },
        },
      },
      { $sort: { sessions: -1 } },
    ]),
    AnalyticsSession.aggregate([
      {
        $match: {
          startedAt: { $gte: range.start, $lte: range.end },
          referrerDomain: { $ne: "" },
        },
      },
      {
        $group: {
          _id: "$referrerDomain",
          sessions: { $sum: 1 },
          trafficSource: { $first: "$trafficSource" },
        },
      },
      { $sort: { sessions: -1 } },
      { $limit: limit },
    ]),
    AnalyticsSession.aggregate([
      {
        $match: {
          startedAt: { $gte: range.start, $lte: range.end },
          $or: [
            { "utm.source": { $ne: "" } },
            { "utm.medium": { $ne: "" } },
            { "utm.campaign": { $ne: "" } },
          ],
        },
      },
      {
        $group: {
          _id: {
            source: "$utm.source",
            medium: "$utm.medium",
            campaign: "$utm.campaign",
          },
          sessions: { $sum: 1 },
        },
      },
      { $sort: { sessions: -1 } },
      { $limit: limit },
    ]),
  ]);

  const totalSessions = sourceAgg.reduce((acc, item) => acc + item.sessions, 0);
  const sources = sourceAgg.map((item) => ({
    ...item,
    share: roundPercent(item.sessions, totalSessions),
  }));

  const topReferrers = referrerAgg.map((row) => ({
    domain: row._id,
    source: row.trafficSource,
    sessions: row.sessions,
    share: roundPercent(row.sessions, totalSessions),
  }));

  const campaigns = campaignAgg.map((row) => ({
    source: row._id.source || "(none)",
    medium: row._id.medium || "(none)",
    campaign: row._id.campaign || "(none)",
    sessions: row.sessions,
  }));

  return {
    range: {
      startDate: range.start.toISOString(),
      endDate: range.end.toISOString(),
      days: range.days,
      preset: range.preset,
    },
    totalSessions,
    sources,
    topReferrers,
    campaigns,
  };
};

export const getAnalyticsDevices = async (query = {}) => {
  const range = resolveDateRange(query);
  const limit = query.limit || 10;

  const [deviceAgg, browserAgg, osAgg] = await Promise.all([
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: "$deviceType", sessions: { $sum: 1 } } },
      { $sort: { sessions: -1 } },
    ]),
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: "$browser", sessions: { $sum: 1 } } },
      { $sort: { sessions: -1 } },
      { $limit: limit },
    ]),
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: "$os", sessions: { $sum: 1 } } },
      { $sort: { sessions: -1 } },
      { $limit: limit },
    ]),
  ]);

  const totalSessions = deviceAgg.reduce((acc, item) => acc + item.sessions, 0);

  return {
    range: {
      startDate: range.start.toISOString(),
      endDate: range.end.toISOString(),
      days: range.days,
      preset: range.preset,
    },
    totalSessions,
    devices: deviceAgg.map((r) => ({
      name: r._id || "desktop",
      sessions: r.sessions,
      share: roundPercent(r.sessions, totalSessions),
    })),
    browsers: browserAgg.map((r) => ({
      name: r._id || "Other",
      sessions: r.sessions,
      share: roundPercent(r.sessions, totalSessions),
    })),
    operatingSystems: osAgg.map((r) => ({
      name: r._id || "Other",
      sessions: r.sessions,
      share: roundPercent(r.sessions, totalSessions),
    })),
  };
};

export const getAnalyticsEngagement = async (query = {}) => {
  const range = resolveDateRange(query);
  const limit = query.limit || 15;

  const [eventAgg, sessionStats] = await Promise.all([
    AnalyticsEvent.aggregate([
      {
        $match: {
          occurredAt: { $gte: range.start, $lte: range.end },
          type: "custom_event",
          eventName: { $ne: "" },
        },
      },
      {
        $group: {
          _id: "$eventName",
          count: { $sum: 1 },
          sessions: { $addToSet: "$sessionId" },
        },
      },
      {
        $project: {
          _id: 0,
          eventName: "$_id",
          count: 1,
          uniqueSessions: { $size: "$sessions" },
        },
      },
      { $sort: { count: -1 } },
      { $limit: limit },
    ]),
    AnalyticsSession.aggregate([
      { $match: { startedAt: { $gte: range.start, $lte: range.end } } },
      {
        $group: {
          _id: null,
          totalSessions: { $sum: 1 },
          engagedSessions: { $sum: { $cond: ["$engaged", 1, 0] } },
          totalEvents: { $sum: "$eventCount" },
        },
      },
    ]),
  ]);

  const s = sessionStats[0] || { totalSessions: 0, engagedSessions: 0, totalEvents: 0 };

  return {
    range: {
      startDate: range.start.toISOString(),
      endDate: range.end.toISOString(),
      days: range.days,
      preset: range.preset,
    },
    totalEvents: s.totalEvents,
    engagedSessions: s.engagedSessions,
    engagedSessionRate: roundPercent(s.engagedSessions, s.totalSessions),
    avgEventsPerSession:
      s.totalSessions > 0 ? Number((s.totalEvents / s.totalSessions).toFixed(2)) : 0,
    events: eventAgg,
  };
};
