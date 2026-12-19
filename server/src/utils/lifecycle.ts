import type { Server } from "node:http";
import { resolve } from "node:path";

export interface HttpTimeoutConfig {
  headersTimeout: number;
  requestTimeout: number;
  keepAliveTimeout: number;
  maxRequestsPerSocket: number;
}

const DEFAULT_KEEP_ALIVE_TIMEOUT_MS = 65_000;
const DEFAULT_HEADERS_TIMEOUT_MS = 66_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_REQUESTS_PER_SOCKET = 1000;

const parsePositiveInt = (
  value: string | undefined,
  fallback: number,
): number => {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;

  return Math.floor(parsed);
};

/**
 * Render sits behind a reverse proxy that may keep idle connections open for
 * around 60 seconds. Keeping the Node keep-alive timeout above that avoids
 * races where the proxy reuses a socket the server is closing; headersTimeout
 * must always be larger than keepAliveTimeout (Node enforces this).
 */
export const resolveHttpTimeouts = (
  env: Record<string, string | undefined> = process.env,
): HttpTimeoutConfig => {
  const keepAliveTimeout = parsePositiveInt(
    env.HTTP_KEEP_ALIVE_TIMEOUT_MS,
    DEFAULT_KEEP_ALIVE_TIMEOUT_MS,
  );
  const configuredHeadersTimeout = parsePositiveInt(
    env.HTTP_HEADERS_TIMEOUT_MS,
    DEFAULT_HEADERS_TIMEOUT_MS,
  );
  const headersTimeout = Math.max(
    configuredHeadersTimeout,
    keepAliveTimeout + 1000,
  );

  return {
    keepAliveTimeout,
    headersTimeout,
    requestTimeout: parsePositiveInt(
      env.HTTP_REQUEST_TIMEOUT_MS,
      DEFAULT_REQUEST_TIMEOUT_MS,
    ),
    maxRequestsPerSocket: parsePositiveInt(
      env.HTTP_MAX_REQUESTS_PER_SOCKET,
      DEFAULT_MAX_REQUESTS_PER_SOCKET,
    ),
  };
};

export const applyHttpTimeouts = (
  server: Pick<
    Server,
    | "headersTimeout"
    | "requestTimeout"
    | "keepAliveTimeout"
    | "maxRequestsPerSocket"
  >,
  config: HttpTimeoutConfig = resolveHttpTimeouts(),
): HttpTimeoutConfig => {
  server.headersTimeout = config.headersTimeout;
  server.requestTimeout = config.requestTimeout;
  server.keepAliveTimeout = config.keepAliveTimeout;
  server.maxRequestsPerSocket = config.maxRequestsPerSocket;

  return config;
};

/**
 * Only trust the proxy hops we actually run behind. In production (Render)
 * that is exactly one hop; trusting every hops (`true`) would let clients
 * spoof X-Forwarded-For and bypass IP based rate limiting.
 */
const parseTrustHops = (raw: string | undefined): number | null => {
  if (!raw) return null;

  const hops = Number(raw);
  if (!Number.isInteger(hops)) return null;

  return hops > 0 ? hops : null;
};

export const resolveTrustProxy = (
  env: Record<string, string | undefined> = process.env,
): number | boolean => {
  const raw = env.TRUST_PROXY?.trim();

  if (raw === "true") return true;
  if (raw === "false" || raw === "0") return false;

  const hops = parseTrustHops(raw);
  if (hops !== null) return hops;

  if (env.NODE_ENV === "production") return 1;

  return env.RENDER === "true" ? 1 : false;
};

export interface HttpServerLike {
  close: (callback?: (error?: Error) => void) => unknown;
  closeIdleConnections?: () => void;
  closeAllConnections?: () => void;
}

type LogFn = (object: unknown, message?: string) => void;

export interface LifecycleLogger {
  info: LogFn;
  error: LogFn;
  warn?: LogFn;
}

export interface GracefulShutdownOptions {
  server?: HttpServerLike | null;
  closeDatabase?: () => Promise<void> | void;
  closeRedis?: () => Promise<void> | void;
  flushSentry?: () => Promise<unknown> | unknown;
  onShutdownStart?: () => void;
  timeoutMs?: number;
  exit?: (code: number) => void;
  logger?: LifecycleLogger;
}

const noopLog: LogFn = () => {};

const withTimeout = async (
  promise: Promise<unknown>,
  timeoutMs: number,
): Promise<"completed" | "timed_out"> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise.then(() => "completed" as const),
      new Promise<"timed_out">((resolve) => {
        timer = setTimeout(() => resolve("timed_out"), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const closeHttpServer = async (
  server: HttpServerLike,
  timeoutMs: number,
  log: LifecycleLogger,
): Promise<void> => {
  let settled = false;
  const closePromise = new Promise<void>((resolve) => {
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;

      const code = (error as NodeJS.ErrnoException | undefined)?.code;
      if (error && code !== "ERR_SERVER_NOT_RUNNING") {
        log.warn?.({ err: error.message }, "HTTP server closed with an error");
      }

      resolve();
    };

    try {
      server.close(finish);
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)));
    }

    // Idle keep-alive sockets should not hold the shutdown open.
    server.closeIdleConnections?.();
  });

  const outcome = await withTimeout(closePromise, timeoutMs);

  if (outcome === "timed_out") {
    log.warn?.(
      { timeoutMs },
      "HTTP server did not close in time; forcing open connections closed",
    );
    server.closeAllConnections?.();
  }
};

const runCloser = async (
  label: string,
  closer: () => Promise<void> | void,
  timeoutMs: number,
  log: LifecycleLogger,
): Promise<void> => {
  try {
    const outcome = await withTimeout(
      Promise.resolve().then(closer),
      timeoutMs,
    );

    if (outcome === "timed_out") {
      log.warn?.({ timeoutMs }, `Timed out closing ${label}`);
    }
  } catch (error) {
    log.error(
      { err: error instanceof Error ? error.message : String(error) },
      `Error closing ${label} during shutdown`,
    );
  }
};

const runShutdownSteps = async (
  options: GracefulShutdownOptions,
  log: LifecycleLogger,
  timeoutMs: number,
): Promise<void> => {
  try {
    options.onShutdownStart?.();
  } catch (error) {
    log.error(
      { err: error instanceof Error ? error.message : String(error) },
      "Shutdown start hook failed",
    );
  }

  if (options.server) {
    await closeHttpServer(options.server, timeoutMs, log);
  }

  if (options.closeDatabase) {
    await runCloser(
      "database connection",
      options.closeDatabase,
      timeoutMs,
      log,
    );
  }

  if (options.closeRedis) {
    await runCloser(
      "Redis connection",
      options.closeRedis,
      Math.min(timeoutMs, 2000),
      log,
    );
  }

  if (options.flushSentry) {
    await runCloser(
      "Sentry flush",
      () => Promise.resolve(options.flushSentry?.()).then(() => undefined),
      Math.min(timeoutMs, 2000),
      log,
    );
  }
};

/**
 * Builds an idempotent graceful shutdown controller. The returned function can
 * be called from multiple signals without running cleanup twice.
 */
export const createGracefulShutdown = (options: GracefulShutdownOptions) => {
  const log: LifecycleLogger = options.logger ?? {
    info: noopLog,
    error: noopLog,
    warn: noopLog,
  };
  const timeoutMs = options.timeoutMs ?? 10_000;
  const exit = options.exit ?? ((code: number) => process.exit(code));

  let inFlight: Promise<void> | null = null;

  return (reason: string, exitCode = 0): Promise<void> => {
    if (inFlight) return inFlight;

    inFlight = (async () => {
      log.info({ reason, exitCode }, "Shutting down gracefully");
      await runShutdownSteps(options, log, timeoutMs);
      log.info({ reason, exitCode }, "Graceful shutdown complete");

      try {
        exit(exitCode);
      } catch (error) {
        log.error(
          { err: error instanceof Error ? error.message : String(error) },
          "Shutdown exit hook failed",
        );
      }
    })();

    return inFlight;
  };
};

export const isMainModule = (): boolean => {
  if (
    typeof require !== "undefined" &&
    typeof module !== "undefined" &&
    require.main === module
  ) {
    return true;
  }

  if (typeof __filename !== "undefined" && process.argv[1]) {
    return resolve(process.argv[1]) === resolve(__filename);
  }

  return false;
};
