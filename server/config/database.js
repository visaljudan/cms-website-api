import mongoose from "mongoose";
import Logger from "../utils/logger.js";

let listenersAttached = false;

export const connectDatabase = async (uri) => {
  if (!uri) {
    throw new Error("MongoDB URI is required to connect.");
  }

  if (!listenersAttached) {
    mongoose.connection.on("error", (err) => {
      Logger.error("MongoDB connection error", { error: err.message });
    });

    mongoose.connection.on("disconnected", () => {
      Logger.warn("MongoDB disconnected");
    });

    listenersAttached = true;
  }

  await mongoose.connect(uri);
  Logger.info("Connected to MongoDB");
  return mongoose.connection;
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    Logger.info("Disconnected from MongoDB");
  }
};
