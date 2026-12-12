import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { getEnv } from "../config/env.js";
import { getImageKitClient, isImageKitConfigured } from "../config/imagekit.js";
import Ad from "../models/ad.model.js";
import Article from "../models/article.model.js";
import Category from "../models/category.model.js";
import User from "../models/user.model.js";
import Logger from "../utils/logger.js";

dotenv.config();

const FIREBASE_STORAGE_REGEX = /https:\/\/firebasestorage\.googleapis\.com\/[^\s"'<>)]+/gi;

const isFirebaseStorageUrl = (url) =>
  typeof url === "string" && url.includes("firebasestorage.googleapis.com");

const deriveFileName = (firebaseUrl, fallbackPrefix) => {
  try {
    const parsed = new URL(firebaseUrl);
    const encodedPath = parsed.pathname.split("/o/")[1] || "";
    const decoded = decodeURIComponent(encodedPath);
    const base = path.basename(decoded).replace(/[^a-zA-Z0-9._-]/g, "_");
    return base ? base.slice(-80) : `${fallbackPrefix}-${Date.now()}.jpg`;
  } catch {
    return `${fallbackPrefix}-${Date.now()}.jpg`;
  }
};

const uploadFromFirebaseUrl = async (client, firebaseUrl, folder, fallbackPrefix) => {
  const fileName = deriveFileName(firebaseUrl, fallbackPrefix);
  const res = await client.files.upload({
    file: firebaseUrl,
    fileName,
    folder: `/cms/${folder}`,
    useUniqueFileName: true,
  });
  return { url: res.url, fileId: res.fileId };
};

export const runFirebaseToImageKitMigration = async ({ execute = false } = {}) => {
  const targets = [
    {
      name: "Article.thumbnail",
      model: Article,
      urlField: "thumbnail",
      fileIdField: "thumbnailFileId",
      folder: "articles",
    },
    {
      name: "Category.image",
      model: Category,
      urlField: "image",
      fileIdField: "imageFileId",
      folder: "category",
    },
    {
      name: "Ad.image",
      model: Ad,
      urlField: "image",
      fileIdField: "imageFileId",
      folder: "ads",
    },
    {
      name: "User.avatar",
      model: User,
      urlField: "avatar",
      fileIdField: "avatarFileId",
      folder: "avatar",
    },
  ];

  const summary = {
    mode: execute ? "execute" : "dry-run",
    scanned: {},
    migrated: [],
    failed: [],
  };

  if (execute && !isImageKitConfigured()) {
    throw new Error(
      "IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT must be configured before running with --execute."
    );
  }

  const client = execute ? getImageKitClient() : null;

  for (const target of targets) {
    const docs = await target.model
      .find({ [target.urlField]: { $regex: "firebasestorage\\.googleapis\\.com", $options: "i" } })
      .select(`_id ${target.urlField} ${target.fileIdField}`)
      .lean();

    summary.scanned[target.name] = docs.length;

    if (!execute) continue;

    for (const doc of docs) {
      const oldUrl = doc[target.urlField];
      if (!isFirebaseStorageUrl(oldUrl)) continue;
      try {
        const uploaded = await uploadFromFirebaseUrl(client, oldUrl, target.folder, target.folder);
        await target.model.updateOne(
          { _id: doc._id },
          {
            $set: {
              [target.urlField]: uploaded.url,
              [target.fileIdField]: uploaded.fileId,
            },
          }
        );
        summary.migrated.push({
          collection: target.name,
          docId: doc._id.toString(),
          oldUrl,
          newUrl: uploaded.url,
          fileId: uploaded.fileId,
        });
      } catch (err) {
        summary.failed.push({
          collection: target.name,
          docId: doc._id.toString(),
          oldUrl,
          error: err?.message || String(err),
        });
      }
    }
  }

  // Scan inline Firebase images embedded in Article.content HTML
  const articlesWithInlineFirebase = await Article.find({
    content: { $regex: "firebasestorage\\.googleapis\\.com", $options: "i" },
  })
    .select("_id content")
    .lean();

  summary.scanned["Article.content (inline)"] = articlesWithInlineFirebase.length;

  if (execute) {
    for (const art of articlesWithInlineFirebase) {
      const matches = Array.from(new Set(art.content.match(FIREBASE_STORAGE_REGEX) || []));
      if (matches.length === 0) continue;

      let nextContent = art.content;
      let changed = false;

      for (const oldUrl of matches) {
        try {
          const uploaded = await uploadFromFirebaseUrl(client, oldUrl, "articles", "inline");
          nextContent = nextContent.split(oldUrl).join(uploaded.url);
          changed = true;
          summary.migrated.push({
            collection: "Article.content",
            docId: art._id.toString(),
            oldUrl,
            newUrl: uploaded.url,
            fileId: uploaded.fileId,
          });
        } catch (err) {
          summary.failed.push({
            collection: "Article.content",
            docId: art._id.toString(),
            oldUrl,
            error: err?.message || String(err),
          });
        }
      }

      if (changed) {
        await Article.updateOne({ _id: art._id }, { $set: { content: nextContent } });
      }
    }
  }

  return summary;
};

const isMainModule = () => {
  if (!process.argv[1]) return false;
  return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
};

if (isMainModule()) {
  const execute = process.argv.includes("--execute");
  const env = getEnv();

  connectDatabase(env.mongoUri)
    .then(async () => {
      Logger.info(
        `Running Firebase Storage -> ImageKit migration (${execute ? "EXECUTE" : "DRY-RUN"})...`
      );
      const summary = await runFirebaseToImageKitMigration({ execute });
      Logger.info("Migration summary", summary);

      if (execute && summary.migrated.length > 0) {
        const manifestPath = path.resolve(
          process.cwd(),
          `imagekit-migration-manifest-${Date.now()}.json`
        );
        await fs.writeFile(manifestPath, JSON.stringify(summary, null, 2), "utf8");
        Logger.info(`Rollback manifest saved to ${manifestPath}`);
      }
    })
    .catch((err) => {
      Logger.error("Firebase-to-ImageKit migration failed", { error: err?.message || String(err) });
      process.exitCode = 1;
    })
    .finally(async () => {
      await disconnectDatabase();
    });
}
