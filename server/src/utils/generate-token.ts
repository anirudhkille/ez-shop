import { env } from "@/config/env.config";
import {
  createAccessToken,
  createRefreshToken,
  isTokenVersionCurrent,
  TokenVerificationError,
  verifyToken,
  type TokenConfig,
  type TokenSubject,
  type VerifiedTokenClaims,
} from "@/utils/token";

export { isTokenVersionCurrent, TokenVerificationError };

export type { TokenSubject, VerifiedTokenClaims };

const tokenConfig = (): TokenConfig => ({
  accessSecret: env.JWT_ACCESS_SECRET,
  refreshSecret: env.JWT_REFRESH_SECRET,
  issuer: env.JWT_ISSUER,
  audience: env.JWT_AUDIENCE,
  legacyCompat: env.JWT_LEGACY_COMPAT,
});

export const generateAccessToken = (user: TokenSubject) =>
  createAccessToken(user, tokenConfig());

export const generateRefreshToken = (user: TokenSubject) =>
  createRefreshToken(user, tokenConfig());

export const verifyAccessToken = (token: string) =>
  verifyToken(token, tokenConfig(), "access");

export const verifyRefreshToken = (token: string) =>
  verifyToken(token, tokenConfig(), "refresh");
