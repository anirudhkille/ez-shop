import mongoose, { type ClientSession } from "mongoose";

import { logger } from "@/config/logger";

/**
 * `null` means the write group is running without a transaction, either
 * because the deployment is a standalone MongoDB or transactions were disabled.
 * Repository helpers accept this directly and simply omit the session option.
 */
export type TransactionSession = ClientSession | null;

export type TransactionMode = "auto" | "enabled" | "disabled";

/**
 * Optional operational override:
 * - `MONGO_TRANSACTIONS=off` (or `false`/`0`): always run the non-transactional
 *   fallback path, e.g. to roll back to the previous behaviour quickly.
 * - `MONGO_TRANSACTIONS=on` (or `true`/`1`): require transactions without a
 *   detection round-trip.
 * - unset/anything else: auto-detect replica set or mongos once and cache it.
 */
const DISABLED_MODES = new Set([
  "0",
  "false",
  "off",
  "disable",
  "disabled",
  "rollback",
]);
const ENABLED_MODES = new Set([
  "1",
  "true",
  "on",
  "enable",
  "enabled",
  "force",
]);

export const parseTransactionMode = (
  value: string | undefined,
): TransactionMode => {
  const normalized = (value ?? "").trim().toLowerCase();

  if (DISABLED_MODES.has(normalized)) return "disabled";
  if (ENABLED_MODES.has(normalized)) return "enabled";
  return "auto";
};

export const transactionMode = (): TransactionMode =>
  parseTransactionMode(process.env.MONGO_TRANSACTIONS);

/**
 * A replica set reports `setName`; a sharded mongos reports `msg: "isdbgrid"`.
 * A standalone mongod has neither and would reject transaction commands.
 */
export const helloSupportsTransactions = (hello: unknown): boolean => {
  if (!hello || typeof hello !== "object") return false;

  const candidate = hello as { setName?: unknown; msg?: unknown };

  return (
    (typeof candidate.setName === "string" && candidate.setName.length > 0) ||
    candidate.msg === "isdbgrid"
  );
};

let cachedSupport: boolean | null = null;
let pendingDetection: Promise<boolean> | null = null;
let detectionFailureLogged = false;

const detectFromConnection = async (): Promise<boolean | null> => {
  const db = mongoose.connection.db;

  if (!db) return null;

  try {
    const hello = await db.admin().command({ hello: 1 });
    return helloSupportsTransactions(hello);
  } catch (error) {
    // Do not cache a failed probe: the connection may still be establishing,
    // and a later call can discover replica-set support.
    if (!detectionFailureLogged) {
      detectionFailureLogged = true;
      logger.warn(
        {
          err: error instanceof Error ? error.message : String(error),
        },
        "Could not detect MongoDB transaction support; using non-transactional fallback",
      );
    }

    return null;
  }
};

/**
 * Detects replica-set/mongos support once and caches the answer. A definitive
 * standalone answer is cached; an unavailable connection is not.
 */
export const connectionSupportsTransactions = async (): Promise<boolean> => {
  if (cachedSupport !== null) return cachedSupport;

  if (!pendingDetection) {
    pendingDetection = detectFromConnection()
      .then((result) => {
        if (result !== null) cachedSupport = result;
        return result ?? false;
      })
      .finally(() => {
        pendingDetection = null;
      });
  }

  return await pendingDetection;
};

/** Test/helper hook for resetting the cached capability decision. */
export const resetTransactionSupportCache = (): void => {
  cachedSupport = null;
  pendingDetection = null;
  detectionFailureLogged = false;
};

/**
 * Runs `work` inside a real MongoDB transaction when the deployment supports
 * it, otherwise runs it once with `null` so the existing standalone code path
 * (including its compensation logic) keeps working. The MongoDB driver's
 * `withTransaction` handles transient transaction retries.
 */
export const runInTransaction = async <T>(
  work: (session: TransactionSession) => Promise<T>,
  options: { label?: string } = {},
): Promise<T> => {
  const mode = transactionMode();

  if (mode === "disabled") return await work(null);

  const supported =
    mode === "enabled" ? true : await connectionSupportsTransactions();

  if (!supported) return await work(null);

  let session: ClientSession;

  try {
    session = await mongoose.startSession();
  } catch (error) {
    if (mode === "enabled") throw error;

    logger.warn(
      {
        err: error instanceof Error ? error.message : String(error),
        label: options.label,
      },
      "Could not start a MongoDB session; using non-transactional fallback",
    );

    return await work(null);
  }

  try {
    return await session.withTransaction(async () => await work(session));
  } finally {
    try {
      await session.endSession();
    } catch {
      // Ending a session must never mask the transaction outcome.
    }
  }
};
