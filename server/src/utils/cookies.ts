import { env } from "@/config/env.config";

const secureCookies = () => env.NODE_ENV === "production";

const refreshCookieBase = () => ({
  httpOnly: true,
  secure: secureCookies(),
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
});

export const refreshCookieOptions = () => ({
  ...refreshCookieBase(),
  sameSite: "lax" as const,
});

export const adminRefreshCookieOptions = () => ({
  ...refreshCookieBase(),
  sameSite: "strict" as const,
});

export const clearRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: secureCookies(),
  sameSite: "lax" as const,
  path: "/",
});

export const clearAdminRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: secureCookies(),
  sameSite: "strict" as const,
  path: "/",
});
