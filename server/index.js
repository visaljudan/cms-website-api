import { createServer } from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { getEnv } from "./config/env.js";
import { closeSocket, initSocket } from "./core/socket.js";
import Logger from "./utils/logger.js";

let httpServer = null;
let isShuttingDown = false;

const gracefulShutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  Logger.info(`Received ${signal}. Starting graceful shutdown...`);

  try {
    await closeSocket();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
    await disconnectDatabase();
    Logger.info("Graceful shutdown complete.");
    process.exit(exitCode);
  } catch (error) {
    Logger.error("Error during graceful shutdown", { error: error.message });
    process.exit(1);
  }
};

const bootstrap = async () => {
  try {
    const env = getEnv();
    await connectDatabase(env.mongoUri);

    const app = createApp();
    httpServer = createServer(app);
    initSocket(httpServer);

    httpServer.listen(env.port, () => {
      Logger.info(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    Logger.error("Failed to start server", { error: error.message, stack: error.stack });
    process.exit(1);
  }
};

process.on("SIGINT", () => void gracefulShutdown("SIGINT", 0));
process.on("SIGTERM", () => void gracefulShutdown("SIGTERM", 0));
process.on("unhandledRejection", (reason) => {
  Logger.error("Unhandled promise rejection", { reason: String(reason) });
  void gracefulShutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (error) => {
  Logger.error("Uncaught exception", { error: error.message, stack: error.stack });
  void gracefulShutdown("uncaughtException", 1);
});

bootstrap();
