import crypto from "node:crypto";
import { getEnv } from "../config/env.js";

const DEFAULT_RETENTION_DAYS = 90;
const DAY_SECONDS = 24 * 60 * 60;

export const getAnalyticsRetentionSeconds = () => {
  const raw = Number(process.env.ANALYTICS_RETENTION_DAYS);
  const days =
    Number.isFinite(raw) && raw >= 7 && raw <= 365 ? Math.floor(raw) : DEFAULT_RETENTION_DAYS;
  return days * DAY_SECONDS;
};

export const toUtcDateKey = (input = new Date()) => {
  const d = input instanceof Date ? input : new Date(input);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Computes a daily-salted keyed hash of an IP address so raw IPs are never stored.
 * Same IP on the same UTC day hashes deterministically for short-window dedup/abuse control,
 * while rotating daily to prevent long-term cross-day tracking or IP reversal.
 */
export const hashIpAddress = (rawIp = "unknown", date = new Date()) => {
  let secret = process.env.ANALYTICS_IP_SALT || process.env.JWT_SECRET || "cms-analytics-fallback";
  try {
    const env = getEnv();
    secret = env.analyticsIpSalt || env.jwtSecret || secret;
  } catch {
    // Fallback when called outside full env bootstrap
  }
  const normalizedIp = String(rawIp || "unknown")
    .trim()
    .replace(/^::ffff:/, "");
  const dateKey = toUtcDateKey(date);
  return crypto
    .createHmac("sha256", secret)
    .update(`${dateKey}:${normalizedIp}`)
    .digest("hex")
    .slice(0, 32);
};

const BOT_USER_AGENT_REGEX =
  /(bot|crawler|spider|slurp|mediapartners-google|adsbot-google|apis-google|feedfetcher|google-inspectiontool|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|applebot|yandex|baiduspider|duckduckbot|bingpreview|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|headlesschrome|phantomjs|puppeteer|playwright|selenium|webdriver|lighthouse|chrome-lighthouse|pagespeed|pingdom|uptimerobot|statuscake|datadog|newrelic|curl\/|wget\/|python-requests|python-urllib|httpx|scrapy|go-http-client|java\/|postmanruntime|insomnia|libwww-perl|apache-httpclient)/i;

export const isBotUserAgent = (userAgent = "") => {
  if (!userAgent || typeof userAgent !== "string") return false;
  return BOT_USER_AGENT_REGEX.test(userAgent);
};

/**
 * Lightweight zero-dependency User-Agent parser returning deviceType, browser, and OS.
 */
export const parseUserAgent = (rawUa = "") => {
  const ua = String(rawUa || "");

  // Device type
  let deviceType = "desktop";
  if (/(ipad|tablet|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    deviceType = "tablet";
  } else if (
    /(mobi|iphone|ipod|blackberry|iemobile|opera mini|windows phone|android.*mobile)/i.test(ua)
  ) {
    deviceType = "mobile";
  }

  // Browser (order matters: Edge/Opera/Samsung/Brave include Chrome/Safari tokens)
  let browser = "Other";
  if (/EdgA?|Edge\//i.test(ua)) {
    browser = "Edge";
  } else if (/OPR\/|Opera/i.test(ua)) {
    browser = "Opera";
  } else if (/SamsungBrowser\//i.test(ua)) {
    browser = "Samsung Internet";
  } else if (/Firefox\/|FxiOS\//i.test(ua)) {
    browser = "Firefox";
  } else if (/Chrome\/|CriOS\//i.test(ua)) {
    browser = "Chrome";
  } else if (/Safari\//i.test(ua)) {
    browser = "Safari";
  }

  // Operating System (check iOS before macOS because iPhone/iPad UAs contain "like Mac OS X")
  let os = "Other";
  if (/iPhone|iPad|iPod|CPU OS|iOS/i.test(ua)) {
    os = "iOS";
  } else if (/Android/i.test(ua)) {
    os = "Android";
  } else if (/Windows NT|Win64|WOW64|Windows/i.test(ua)) {
    os = "Windows";
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "macOS";
  } else if (/CrOS/i.test(ua)) {
    os = "ChromeOS";
  } else if (/Linux|X11/i.test(ua)) {
    os = "Linux";
  }

  return { deviceType, browser, os };
};

export const normalizePath = (rawPath = "/") => {
  if (!rawPath || typeof rawPath !== "string") return "/";
  let cleaned = rawPath.trim();
  // Strip origin if a full URL was accidentally supplied
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      cleaned = new URL(cleaned).pathname;
    } catch {
      return "/";
    }
  }
  cleaned = cleaned.split("?")[0].split("#")[0];
  cleaned = cleaned.replace(/\/{2,}/g, "/");
  if (!cleaned.startsWith("/")) {
    cleaned = `/${cleaned}`;
  }
  if (cleaned.length > 1 && cleaned.endsWith("/")) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned.slice(0, 200) || "/";
};

export const extractReferrerDomain = (referrerUrl = "", ownHost = "") => {
  if (!referrerUrl || typeof referrerUrl !== "string") return "";
  try {
    const parsed = new URL(referrerUrl.trim());
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const normalizedOwn = String(ownHost || "")
      .toLowerCase()
      .replace(/:\d+$/, "")
      .replace(/^www\./, "");
    if (!host || (normalizedOwn && host === normalizedOwn)) {
      return "";
    }
    return host.slice(0, 120);
  } catch {
    return "";
  }
};

const SEARCH_DOMAINS = [
  "google.",
  "bing.com",
  "duckduckgo.com",
  "search.yahoo.com",
  "yahoo.com",
  "baidu.com",
  "yandex.",
  "ecosia.org",
  "search.brave.com",
  "startpage.com",
  "qwant.com",
  "ask.com",
];

const SOCIAL_DOMAINS = [
  "facebook.com",
  "m.facebook.com",
  "l.facebook.com",
  "fb.com",
  "t.co",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "lnkd.in",
  "instagram.com",
  "l.instagram.com",
  "reddit.com",
  "old.reddit.com",
  "youtube.com",
  "youtu.be",
  "tiktok.com",
  "pinterest.com",
  "threads.net",
  "mastodon.social",
  "bsky.app",
  "telegram.org",
  "t.me",
  "whatsapp.com",
  "discord.com",
];

const matchesDomainList = (domain, list) =>
  list.some((entry) => {
    if (entry.endsWith(".")) {
      return domain.startsWith(entry) || domain.includes(`.${entry}`);
    }
    return domain === entry || domain.endsWith(`.${entry}`);
  });

export const classifyTrafficSource = ({ referrerDomain = "", utm = {} } = {}) => {
  const hasUtmCampaign = Boolean(
    (utm?.source && String(utm.source).trim()) ||
    (utm?.campaign && String(utm.campaign).trim()) ||
    (utm?.medium && String(utm.medium).trim())
  );

  if (hasUtmCampaign) {
    const medium = String(utm?.medium || "").toLowerCase();
    if (["organic", "seo", "search"].includes(medium) && !utm?.campaign) {
      return "search";
    }
    if (["social", "social-media"].includes(medium) && !utm?.campaign) {
      return "social";
    }
    return "campaign";
  }

  const domain = String(referrerDomain || "")
    .toLowerCase()
    .trim();
  if (!domain) return "direct";
  if (matchesDomainList(domain, SEARCH_DOMAINS)) return "search";
  if (matchesDomainList(domain, SOCIAL_DOMAINS)) return "social";
  return "referral";
};

const BLOCKED_METADATA_KEY_REGEX =
  /(password|token|secret|auth|cookie|email|phone|credit|card|ssn)/i;

export const sanitizeMetadata = (raw = {}, { maxKeys = 10, maxBytes = 2048 } = {}) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result = {};
  let count = 0;

  for (const [key, value] of Object.entries(raw)) {
    if (count >= maxKeys) break;
    const safeKey = String(key).trim().slice(0, 40);
    if (!safeKey || BLOCKED_METADATA_KEY_REGEX.test(safeKey)) continue;

    if (typeof value === "number" && Number.isFinite(value)) {
      result[safeKey] = value;
      count += 1;
    } else if (typeof value === "boolean") {
      result[safeKey] = value;
      count += 1;
    } else if (typeof value === "string") {
      result[safeKey] = value.trim().slice(0, 120);
      count += 1;
    }
  }

  try {
    if (Buffer.byteLength(JSON.stringify(result), "utf8") > maxBytes) {
      return {};
    }
  } catch {
    return {};
  }

  return result;
};
