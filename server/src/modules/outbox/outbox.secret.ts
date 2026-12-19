import { createHash, timingSafeEqual } from "node:crypto";

export const INTERNAL_JOB_SECRET_HEADER = "x-internal-job-secret";

export type InternalJobSecretResult =
  "ok" | "missing" | "invalid" | "not_configured";

/**
 * Constant-time comparison over fixed-length SHA-256 digests. Fails closed when
 * the server has no secret configured, and rejects duplicate header arrays
 * rather than guessing which value to trust.
 */
export const verifyInternalJobSecret = (
  provided: string | string[] | undefined | null,
  expected: string | undefined | null = process.env.INTERNAL_JOB_SECRET,
): InternalJobSecretResult => {
  if (!expected || expected.trim().length === 0) return "not_configured";
  if (provided === undefined || provided === null) return "missing";
  if (Array.isArray(provided)) return "invalid";
  if (provided.length === 0) return "missing";

  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();

  return timingSafeEqual(expectedDigest, providedDigest) ? "ok" : "invalid";
};
