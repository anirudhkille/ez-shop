import type { NextFunction, Request, Response } from "express";

import { sendResponse } from "@/utils/response";

export const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;

export const resolveRequestTimeoutMs = (
  env: Record<string, string | undefined> = process.env,
): number => {
  const parsed = Number(env.REQUEST_TIMEOUT_MS);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_REQUEST_TIMEOUT_MS;
  }

  return Math.floor(parsed);
};

/**
 * Sends a normal JSON error when a handler has not finished within the
 * configured budget, instead of leaving the client to hit the socket timeout.
 * The HTTP server requestTimeout stays larger than this so this response wins.
 */
export const createRequestTimeout = (
  timeoutMs: number = resolveRequestTimeoutMs(),
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      next();
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const clear = () => {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    };

    timer = setTimeout(() => {
      timer = undefined;

      if (res.headersSent || res.writableEnded) return;

      req.setTimeout?.(0);
      sendResponse(res, 408, "Request timed out", {
        code: "REQUEST_TIMEOUT",
      });
    }, timeoutMs);

    timer.unref?.();

    res.once("finish", clear);
    res.once("close", clear);

    next();
  };
};
