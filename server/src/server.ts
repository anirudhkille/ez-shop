import type { Server } from "node:http";
import mongoose from "mongoose";

import { flushSentry } from "./config/sentry";

import { env } from "./config/env.config";
import { ensureCriticalIndexes } from "./config/indexes";
import { logger } from "./config/logger";
import { redis } from "./config/redis";

import { databaseConnection } from "./config/database";
import Product from "./modules/product/product.model";
import { warmRedisHealth } from "./utils/redis-health";
import {
  applyHttpTimeouts,
  createGracefulShutdown,
  resolveHttpTimeouts,
} from "./utils/lifecycle";
import { isAppReady, setAppReady } from "./utils/readiness";

import app from "./app";

export { isAppReady, setAppReady };
export const isReady = isAppReady;

const backfillProductNameLower = async () => {
  const result = await Product.updateMany(
    { nameLower: { $exists: false } },
    [{ $set: { nameLower: { $toLower: "$name" } } }],
    { updatePipeline: true },
  );

  if (result.modifiedCount > 0) {
    logger.info(
      { count: result.modifiedCount },
      "Backfilled normalized product names for prefix search",
    );
  }
};

const closeDatabaseConnection = async () => {
  if (mongoose.connection.readyState === 0) return;

  await mongoose.connection.close();
};

const closeRedisConnection = async () => {
  if (!redis) return;

  const client = redis as unknown as {
    disconnect?: () => unknown;
    quit?: () => unknown;
    close?: () => unknown;
  };

  if (typeof client.disconnect === "function") {
    await client.disconnect();
    return;
  }

  if (typeof client.quit === "function") {
    await client.quit();
    return;
  }

  if (typeof client.close === "function") {
    await client.close();
  }
};

let httpServer: Server | null = null;
let activeShutdown:
  ((reason: string, exitCode?: number) => Promise<void>) | null = null;
let processHandlersRegistered = false;

const exitAfterFatalError = async (reason: string, error: unknown) => {
  logger.fatal(
    { err: error instanceof Error ? error.message : String(error) },
    reason,
  );
  setAppReady(false);

  if (activeShutdown) {
    await activeShutdown(reason, 1);
    return;
  }

  await flushSentry(2000);
  process.exit(1);
};

const registerProcessHandlers = () => {
  if (processHandlersRegistered) return;
  processHandlersRegistered = true;

  const handleSignal = (signal: NodeJS.Signals) => {
    logger.info({ signal }, "Shutdown signal received");

    if (activeShutdown) {
      void activeShutdown(signal, 0);
      return;
    }

    setAppReady(false);
    process.exit(0);
  };

  process.once("SIGTERM", () => handleSignal("SIGTERM"));
  process.once("SIGINT", () => handleSignal("SIGINT"));
  process.once("uncaughtException", (error) => {
    void exitAfterFatalError("Uncaught exception", error);
  });
  process.once("unhandledRejection", (reason) => {
    void exitAfterFatalError("Unhandled rejection", reason);
  });
};

export const startServer = async () => {
  registerProcessHandlers();

  try {
    await databaseConnection();
    if (mongoose.connection.readyState === 1) {
      await ensureCriticalIndexes();
    } else {
      logger.warn("Skipping critical index ensure: database is not connected");
    }
    await backfillProductNameLower();
    void warmRedisHealth();
    const port = env.PORT;
    const server = app.listen(port, () => {
      setAppReady(true);
      logger.info(`Server Listening @ ${port}`);
    });

    applyHttpTimeouts(server, resolveHttpTimeouts());
    httpServer = server;
    activeShutdown = createGracefulShutdown({
      server,
      closeDatabase: closeDatabaseConnection,
      closeRedis: closeRedisConnection,
      flushSentry: () => flushSentry(2000),
      onShutdownStart: () => setAppReady(false),
      timeoutMs: 10_000,
      exit: (code) => process.exit(code),
      logger,
    });
  } catch (error) {
    logger.error(error, "Failed to start server");

    await flushSentry(2000);

    process.exit(1);
  }
};

export const getHttpServer = (): Server | null => httpServer;

// Start unconditionally: under `tsx watch` the entrypoint detection can fail
// because the loader owns process.argv[1], which left dev/e2e servers with no
// listening socket. Unit tests import `app` directly, never this module.
void startServer();
