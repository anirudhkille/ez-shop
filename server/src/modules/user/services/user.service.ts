import { Types } from "mongoose";
import { env } from "@/config/env.config";
import {
  generateAccessToken,
  generateRefreshToken,
  isTokenVersionCurrent,
  verifyRefreshToken,
} from "@/utils/generate-token";
import { generateOtp } from "@/utils/generate-otp";
import {
  createResetToken,
  RESET_TOKEN_TTL_MS,
  resetSessionKey,
} from "@/utils/password-reset";
import { sendEmail } from "@/services/email.service";
import { resetPasswordTemplate } from "@/templates/reset-email.template";
import { verifyEmailTemplate } from "@/templates/verify-email.template";
import * as sessionRepository from "@/modules/user/session.repository";
import { logger } from "@/config/logger";
import { AppError } from "@/utils/app-error";
import * as userRepository from "@/modules/user/user.repository";
import type { IUser } from "@/modules/user/user.model";
import { hashToken } from "@/utils/token-hash";
import { getGoogleAuthURL } from "../user.google";
import { verifyDummyPassword } from "@/utils/dummy-password";
import { safeEqualStrings } from "@/utils/timing-safe";
import * as securityService from "@/modules/security/services/security.service";
import { isAccountActive } from "@/modules/security/security.policy";

export {
  deleteUserById,
  getAllUsers,
  getUserAdminDetail,
  getUserById,
} from "./user.admin.service";

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type SecurityContext = securityService.SecurityContext;

const saveRefreshSession = async (userId: string, refreshToken: string) => {
  await sessionRepository.upsert(
    `refresh:${userId}`,
    hashToken(refreshToken),
    new Date(Date.now() + REFRESH_TTL_MS),
  );
};

const tokenSubject = (user: {
  _id: unknown;
  role: string;
  tokenVersion?: number;
}) => ({
  _id: String(user._id),
  role: user.role,
  tokenVersion: user.tokenVersion ?? 0,
});

const issueTokens = (user: {
  _id: unknown;
  role: string;
  tokenVersion?: number;
}) => {
  const subject = tokenSubject(user);
  return {
    accessToken: generateAccessToken(subject),
    refreshToken: generateRefreshToken(subject),
  };
};

export const signUp = async (name: string, email: string, password: string) => {
  const userExists = await userRepository.findByEmail(email);
  if (userExists) {
    throw new AppError("Email already registered", 409);
  }

  const otp = generateOtp();

  await sessionRepository.upsert(
    `signup:${email}`,
    JSON.stringify({ name, email, password, otp }),
    new Date(Date.now() + 10 * 60 * 1000),
  );

  await sendEmail({
    to: email,
    subject: "Verify Your Email",
    html: verifyEmailTemplate(email, otp),
  });

  return { sent: true };
};

export const verifySignupOTP = async (email: string, otp: string) => {
  const session = await sessionRepository.findByKey(`signup:${email}`);

  if (!session) {
    throw new AppError("OTP expired", 400);
  }

  const data = JSON.parse(session.value) as {
    name?: string;
    email: string;
    otp: string;
    password: string;
  };

  if (!safeEqualStrings(data.otp, otp)) {
    throw new AppError("Invalid OTP", 400);
  }

  const newUser = await userRepository.createUser({
    name: data.name,
    email: data.email,
    password: data.password,
    isEmailVerified: true,
  });

  const { accessToken, refreshToken } = issueTokens(newUser);

  try {
    await saveRefreshSession(String(newUser._id), refreshToken);
  } catch (error) {
    // The signup session is still intact, so remove the half-created account
    // and let the same OTP complete the flow on retry.
    try {
      await userRepository.deleteById(String(newUser._id));
    } catch (cleanupError) {
      logger.error(
        { error: cleanupError, userId: newUser._id },
        "Failed to roll back a user after a signup session failure",
      );
    }

    logger.error(
      { error, userId: newUser._id },
      "Failed to persist the refresh session during signup",
    );
    throw new AppError("Could not complete signup. Please try again.", 500);
  }

  try {
    await sessionRepository.deleteByKey(`signup:${email}`);
  } catch (error) {
    // The account and refresh session are already valid; a stale OTP record
    // will expire on its own and must not turn a successful signup into a 500.
    logger.warn(
      { error, email },
      "Failed to clear the consumed signup OTP session",
    );
  }

  return {
    accessToken,
    refreshToken,
    user: {
      id: newUser._id,
      name: newUser.name,
      email: newUser.email,
    },
  };
};

export const login = async (
  email: string,
  password: string,
  context?: SecurityContext,
) => {
  await securityService.assertLoginAllowed("user", email, context);

  const user = await userRepository.findByEmail(email);
  const passwordMatches = user
    ? await user.matchPassword(password)
    : await verifyDummyPassword(password);

  if (!user || !passwordMatches) {
    await securityService.recordLoginFailure("user", email, context, {
      accountId: user ? String(user._id) : undefined,
      email: user?.email ?? email,
    });
    throw new AppError("Invalid email or password", 401);
  }

  if (!isAccountActive(user)) {
    await securityService.logSecurityEvent({
      scope: "user",
      event: "login_failure",
      accountId: String(user._id),
      email: user.email,
      metadata: { reason: "inactive" },
      context,
    });
    throw new AppError("Account is disabled", 403, "ACCOUNT_DISABLED");
  }

  await securityService.clearLoginFailures("user", email);

  const { accessToken, refreshToken } = issueTokens(user);

  await saveRefreshSession(String(user._id), refreshToken);

  await securityService.logSecurityEvent({
    scope: "user",
    event: "login_success",
    accountId: String(user._id),
    email: user.email,
    context,
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

const genericResetMessage =
  "If an account exists, a password reset link has been sent.";

export const forgotPassword = async (email: string) => {
  const user = await userRepository.findByEmail(email);

  if (!user) {
    return { message: genericResetMessage };
  }

  const token = createResetToken();
  const sessionKey = resetSessionKey(token);

  await sessionRepository.create({
    key: sessionKey,
    value: String(user._id),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  });

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;

  await sendEmail({
    to: user.email,
    subject: "Reset your EZ Shop password",
    html: resetPasswordTemplate(user.name || "User", resetUrl),
  });

  return { sent: true };
};

export const resetPassword = async (
  token: string,
  newPassword: string,
  context?: SecurityContext,
) => {
  const sessionKey = resetSessionKey(token);
  const session = await sessionRepository.consumeUnexpired(sessionKey);

  if (!session) {
    throw new AppError("Invalid or expired reset token", 400);
  }

  const user = await userRepository.findById(String(session.value));

  if (!user) {
    throw new AppError("User not found", 404);
  }

  // Revoke first: if the save below fails, the user is merely logged out.
  // The reverse order would leave a usable refresh token after a password
  // reset when the delete fails.
  await sessionRepository.deleteByKey(`refresh:${user._id}`);

  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.password = newPassword;
  await user.save();

  await securityService.logSecurityEvent({
    scope: "user",
    event: "password_reset",
    accountId: String(user._id),
    email: user.email,
    context,
  });
  await securityService.logSecurityEvent({
    scope: "user",
    event: "sessions_revoked",
    accountId: String(user._id),
    email: user.email,
    metadata: { reason: "password_reset" },
    context,
  });

  return { reset: true };
};

export const getProfile = async (userId: string) => {
  const user = await userRepository.findById(userId, "-password -tokenVersion");

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};

export const updatePassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string,
  context?: SecurityContext,
) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (!user.password) {
    throw new AppError("Cannot change password for OAuth accounts", 400);
  }

  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    throw new AppError("Current password is incorrect", 400);
  }

  // Changing a password invalidates other sessions. Do it before the save so
  // a failure can never leave an old refresh token alive.
  await sessionRepository.deleteByKey(`refresh:${user._id}`);

  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.password = newPassword;
  await user.save();

  await securityService.logSecurityEvent({
    scope: "user",
    event: "password_changed",
    accountId: String(user._id),
    email: user.email,
    context,
  });
  await securityService.logSecurityEvent({
    scope: "user",
    event: "sessions_revoked",
    accountId: String(user._id),
    email: user.email,
    metadata: { reason: "password_changed" },
    context,
  });

  return { updated: true };
};

type ProfileUpdateInput = Partial<Pick<IUser, "name" | "phone" | "avatar">>;

export const updateProfile = async (
  userId: string,
  updates: ProfileUpdateInput,
) => {
  const allowedFields = ["name", "phone", "avatar"] as const;
  const sanitized: ProfileUpdateInput = {};

  for (const field of allowedFields) {
    if (updates[field] !== undefined) sanitized[field] = updates[field];
  }

  const user = await userRepository.findByIdAndUpdate(
    userId,
    sanitized,
    "-password -tokenVersion",
  );

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};

export const refreshToken = async (token: string) => {
  if (!token) {
    throw new AppError("No refresh token", 401);
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    throw new AppError("Invalid refresh token", 403);
  }

  const userId = String(decoded._id);
  const sessionKey = `refresh:${userId}`;
  if (!Types.ObjectId.isValid(userId)) {
    throw new AppError("Invalid refresh token", 403);
  }
  const user = await userRepository.findById(userId, "-password");

  if (
    !user ||
    !isAccountActive(user) ||
    !isTokenVersionCurrent(decoded.tokenVersion, user.tokenVersion)
  ) {
    // A revoked/stale refresh token must not be replayable, even if the
    // session row deletion failed during the password change.
    try {
      await sessionRepository.deleteByKey(sessionKey);
    } catch (error) {
      logger.error(
        { error, userId },
        "Failed to clear a revoked refresh session",
      );
    }
    throw new AppError("Invalid refresh token", 403);
  }

  const subject = tokenSubject(user);
  const newRefreshToken = generateRefreshToken(subject);
  const newAccessToken = generateAccessToken(subject);

  const session = await sessionRepository.rotate(
    sessionKey,
    hashToken(token),
    hashToken(newRefreshToken),
    new Date(Date.now() + REFRESH_TTL_MS),
  );

  if (!session) {
    throw new AppError("Refresh token mismatch", 403);
  }

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};

export const logout = async (token: string, context?: SecurityContext) => {
  if (token) {
    try {
      const decoded = verifyRefreshToken(token);
      await sessionRepository.consume(`refresh:${decoded._id}`);
      await securityService.logSecurityEvent({
        scope: "user",
        event: "sessions_revoked",
        accountId: String(decoded._id),
        metadata: { reason: "logout" },
        context,
      });
    } catch {
      // An invalid or expired token has no session to revoke; logout still succeeds.
    }
  }

  return { loggedOut: true };
};

export const googleAuthURL = (state?: string) => {
  return getGoogleAuthURL(state);
};

export const googleLogin = async (
  googleUser: {
    email?: string;
    name?: string;
    googleId: string;
    avatar?: string;
  },
  context?: SecurityContext,
) => {
  if (!googleUser || !googleUser.email) {
    throw new AppError("Invalid Google user data", 400);
  }

  let user = await userRepository.findByEmail(googleUser.email);

  if (!user) {
    user = await userRepository.createUser({
      name: googleUser.name,
      email: googleUser.email,
      googleId: googleUser.googleId,
      avatar: googleUser.avatar,
    });
  } else if (!isAccountActive(user)) {
    throw new AppError("Account is disabled", 403, "ACCOUNT_DISABLED");
  }

  const { accessToken, refreshToken } = issueTokens(user);

  await saveRefreshSession(String(user._id), refreshToken);

  await securityService.logSecurityEvent({
    scope: "user",
    event: "login_success",
    accountId: String(user._id),
    email: user.email,
    metadata: { provider: "google" },
    context,
  });

  return {
    accessToken,
    refreshToken,
    user: {
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
    },
  };
};
