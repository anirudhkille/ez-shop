import jwt, { type JwtPayload } from "jsonwebtoken";

export const TOKEN_ALGORITHM = "HS256" as const;

/** Short-lived access tokens limit the blast radius of a leaked token. */
export const ACCESS_TOKEN_TTL = "15m";
export const REFRESH_TOKEN_TTL = "7d";

export const ACCESS_TOKEN_MAX_LIFETIME_SECONDS = 60 * 60;
export const REFRESH_TOKEN_MAX_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

export type TokenType = "access" | "refresh";

export interface TokenSubject {
  _id: string;
  role: string;
  tokenVersion?: number | null;
}

export interface TokenConfig {
  accessSecret: string;
  refreshSecret: string;
  issuer: string;
  audience: string;
  /**
   * Accept tokens minted before issuer/audience/type/tokenVersion were added.
   * They still need a valid signature, expiry and HS256 header, and their
   * missing tokenVersion is treated as 0.
   */
  legacyCompat: boolean;
  now?: () => number;
}

export type TokenVerificationReason =
  | "invalid_token"
  | "expired"
  | "missing_id"
  | "missing_role"
  | "invalid_issuer"
  | "invalid_audience"
  | "invalid_type"
  | "invalid_token_version"
  | "missing_expiry"
  | "lifetime_too_long";

export class TokenVerificationError extends Error {
  public readonly reason: TokenVerificationReason;

  constructor(reason: TokenVerificationReason) {
    super("Invalid or expired token");
    this.name = "TokenVerificationError";
    this.reason = reason;
    Object.setPrototypeOf(this, TokenVerificationError.prototype);
  }
}

export interface VerifiedTokenClaims {
  _id: string;
  role: string;
  tokenVersion: number;
  type: TokenType;
  /** True when issuer/audience/type were absent (pre-hardening token). */
  legacy: boolean;
  iss?: string;
  aud?: string | string[];
  iat?: number;
  exp: number;
}

export interface ClaimValidationOptions {
  type: TokenType;
  issuer: string;
  audience: string;
  legacyCompat: boolean;
  maxLifetimeSeconds: number;
  nowSeconds: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readNormalizedVersion = (value: unknown): number | null => {
  // A missing version only appears on legacy tokens or accounts created before
  // tokenVersion existed; both mean version 0.
  if (value === undefined) return 0;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > Number.MAX_SAFE_INTEGER
  ) {
    return null;
  }
  return value;
};

const audienceMatches = (audience: unknown, expected: string): boolean => {
  if (typeof audience === "string") return audience === expected;
  if (Array.isArray(audience)) {
    return audience.some((entry) => entry === expected);
  }
  return false;
};

const validateIssuerClaim = (
  payload: Record<string, unknown>,
  options: ClaimValidationOptions,
): boolean => {
  if (payload.iss === undefined) {
    if (!options.legacyCompat) {
      throw new TokenVerificationError("invalid_issuer");
    }
    return true;
  }
  if (payload.iss !== options.issuer) {
    throw new TokenVerificationError("invalid_issuer");
  }
  return false;
};

const validateAudienceClaim = (
  payload: Record<string, unknown>,
  options: ClaimValidationOptions,
): boolean => {
  if (payload.aud === undefined) {
    if (!options.legacyCompat) {
      throw new TokenVerificationError("invalid_audience");
    }
    return true;
  }
  if (!audienceMatches(payload.aud, options.audience)) {
    throw new TokenVerificationError("invalid_audience");
  }
  return false;
};

const validateTypeClaim = (
  payload: Record<string, unknown>,
  options: ClaimValidationOptions,
): boolean => {
  if (payload.type === undefined) {
    if (!options.legacyCompat) {
      throw new TokenVerificationError("invalid_type");
    }
    return true;
  }
  if (payload.type !== options.type) {
    throw new TokenVerificationError("invalid_type");
  }
  return false;
};

const validateExpiry = (
  payload: Record<string, unknown>,
  options: ClaimValidationOptions,
) => {
  const exp = payload.exp;
  if (typeof exp !== "number" || !Number.isFinite(exp)) {
    throw new TokenVerificationError("missing_expiry");
  }
  if (exp <= options.nowSeconds) {
    throw new TokenVerificationError("expired");
  }

  const iat = payload.iat;
  if (typeof iat === "number" && Number.isFinite(iat)) {
    if (exp - iat > options.maxLifetimeSeconds) {
      throw new TokenVerificationError("lifetime_too_long");
    }
    if (iat > options.nowSeconds + 60) {
      throw new TokenVerificationError("invalid_token");
    }
    return { exp, iat };
  }

  return { exp, iat: undefined };
};

const validateIdentity = (payload: Record<string, unknown>) => {
  const _id = payload._id;
  if (typeof _id !== "string" || _id.trim().length === 0) {
    throw new TokenVerificationError("missing_id");
  }

  const role = payload.role;
  if (typeof role !== "string" || role.trim().length === 0) {
    throw new TokenVerificationError("missing_role");
  }

  return { _id, role };
};

/**
 * Pure claim checks used by both access and refresh verification. Run after
 * `jsonwebtoken` has checked the HS256 signature and timestamp claims.
 */
export const validateTokenClaims = (
  payload: unknown,
  options: ClaimValidationOptions,
): VerifiedTokenClaims => {
  if (!isRecord(payload)) {
    throw new TokenVerificationError("invalid_token");
  }

  const { _id, role } = validateIdentity(payload);

  const legacyChecks = [
    validateIssuerClaim(payload, options),
    validateAudienceClaim(payload, options),
    validateTypeClaim(payload, options),
  ];
  const legacy = legacyChecks.some((missingClaim) => missingClaim);

  const tokenVersion = readNormalizedVersion(payload.tokenVersion);
  if (tokenVersion === null) {
    throw new TokenVerificationError("invalid_token_version");
  }

  const { exp, iat } = validateExpiry(payload, options);

  return {
    _id,
    role,
    tokenVersion,
    type: options.type,
    legacy,
    ...(typeof payload.iss === "string" ? { iss: payload.iss } : {}),
    ...(typeof payload.aud === "string" || Array.isArray(payload.aud)
      ? { aud: payload.aud as string | string[] }
      : {}),
    ...(iat !== undefined ? { iat } : {}),
    exp,
  };
};

export const isTokenVersionCurrent = (
  claimedVersion: number | null | undefined,
  accountVersion: number | null | undefined,
): boolean => {
  const claimed = claimedVersion ?? 0;
  const current = accountVersion ?? 0;
  return claimed === current;
};

const signWithConfig = (
  subject: TokenSubject,
  config: TokenConfig,
  type: TokenType,
  expiresIn: jwt.SignOptions["expiresIn"],
) => {
  const secret = type === "access" ? config.accessSecret : config.refreshSecret;

  return jwt.sign(
    {
      _id: subject._id,
      role: subject.role,
      tokenVersion: subject.tokenVersion ?? 0,
      type,
    },
    secret,
    {
      algorithm: TOKEN_ALGORITHM,
      expiresIn,
      issuer: config.issuer,
      audience: config.audience,
      subject: subject._id,
    },
  );
};

export const createAccessToken = (subject: TokenSubject, config: TokenConfig) =>
  signWithConfig(subject, config, "access", ACCESS_TOKEN_TTL);

export const createRefreshToken = (
  subject: TokenSubject,
  config: TokenConfig,
) => signWithConfig(subject, config, "refresh", REFRESH_TOKEN_TTL);

const isExpiredError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  (error as { name?: string }).name === "TokenExpiredError";

export const verifyToken = (
  token: string,
  config: TokenConfig,
  expectedType: TokenType,
): VerifiedTokenClaims => {
  const secret =
    expectedType === "access" ? config.accessSecret : config.refreshSecret;
  const nowMs = config.now ? config.now() : Date.now();

  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, secret, {
      algorithms: [TOKEN_ALGORITHM],
    });
  } catch (error) {
    throw new TokenVerificationError(
      isExpiredError(error) ? "expired" : "invalid_token",
    );
  }

  return validateTokenClaims(decoded, {
    type: expectedType,
    issuer: config.issuer,
    audience: config.audience,
    legacyCompat: config.legacyCompat,
    maxLifetimeSeconds:
      expectedType === "access"
        ? ACCESS_TOKEN_MAX_LIFETIME_SECONDS
        : REFRESH_TOKEN_MAX_LIFETIME_SECONDS,
    nowSeconds: Math.floor(nowMs / 1000),
  });
};
