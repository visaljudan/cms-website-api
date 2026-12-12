import ImageKit from "@imagekit/nodejs";
import { ServiceUnavailableError } from "../core/errors.js";
import { getEnv } from "./env.js";

let cachedClient = null;
let overrideClient = null;

export const isImageKitConfigured = () => {
  if (overrideClient) return true;
  const env = getEnv();
  return Boolean(env.imageKitPublicKey && env.imageKitPrivateKey && env.imageKitUrlEndpoint);
};

export const getImageKitClient = () => {
  if (overrideClient) return overrideClient;

  const env = getEnv();
  if (!env.imageKitPublicKey || !env.imageKitPrivateKey || !env.imageKitUrlEndpoint) {
    throw new ServiceUnavailableError(
      "ImageKit media storage is not configured on the server.",
      "IMAGEKIT_NOT_CONFIGURED"
    );
  }

  if (!cachedClient) {
    cachedClient = new ImageKit({
      privateKey: env.imageKitPrivateKey,
    });
  }

  return cachedClient;
};

export const resetImageKitClient = () => {
  cachedClient = null;
  overrideClient = null;
};

export const setImageKitClientForTests = (client) => {
  overrideClient = client || null;
};
