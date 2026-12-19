import crypto from "crypto";

/**
 * Constant-time comparison for short secrets such as OTPs. Comparing buffers
 * of equal length avoids the early-exit timing of `===`.
 */
export const safeEqualStrings = (left: string, right: string): boolean => {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};
