import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

import { logger } from "@/config/logger";

export const REQUEST_ID_HEADER = "x-request-id";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export const sanitizeRequestId = (value: unknown): string | null => {
  const raw = Array.isArray(value) ? value[0] : value;

  if (typeof raw !== "string") return null;

  const trimmed = raw.trim();

  return REQUEST_ID_PATTERN.test(trimmed) ? trimmed : null;
};

export const resolveRequestId = (incoming: unknown): string =>
  sanitizeRequestId(incoming) ?? randomUUID();

export const isHealthPath = (path: string): boolean =>
  path.startsWith("/api/health");

export const shouldSkipRequestLog = (path: string): boolean =>
  isHealthPath(path);

type RequestWithId = Request & { requestId?: string };

export const getRequestId = (req: Request, res: Response): string =>
  (req as RequestWithId).requestId ??
  (typeof res.locals.requestId === "string" ? res.locals.requestId : "");

export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const requestId = resolveRequestId(req.headers[REQUEST_ID_HEADER]);

  (req as RequestWithId).requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader(REQUEST_ID_HEADER, requestId);

  next();
};

/**
 * Logs request metadata only. The query string is deliberately excluded so
 * reset tokens, search terms or accidentally supplied credentials never reach
 * the logs; only the pathname, status and duration are recorded.
 */
export const requestLogger = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (shouldSkipRequestLog(req.path)) {
    next();
    return;
  }

  const startedAt = process.hrtime.bigint();
  // Capture the full pathname before mounted routers can rewrite req.url.
  const path = req.path;

  res.once("finish", () => {
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const status = res.statusCode;
    const payload = {
      requestId: getRequestId(req, res),
      method: req.method,
      path,
      status,
      durationMs: Math.round(elapsedMs * 1000) / 1000,
    };

    if (status >= 500) {
      logger.error(payload, "Request completed");
    } else if (status >= 400) {
      logger.warn(payload, "Request completed");
    } else {
      logger.info(payload, "Request completed");
    }
  });

  next();
};
