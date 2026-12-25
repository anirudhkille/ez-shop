import crypto from "crypto";
import { AppError } from "@/utils/app-error";
import { env } from "@/config/env.config";
import { resetPasswordTemplate } from "@/templates/reset-email.template";
import { sendEmail } from "@/services/email.service";
import {
  generateAccessToken,
  generateRefreshToken,
} from "@/utils/generate-token";
import { hashToken } from "@/utils/token-hash";
import { verifyDummyPassword } from "@/utils/dummy-password";
import * as adminRepository from "@/modules/admin/admin.repository";
import type { IAdmin } from "@/modules/admin/admin.model";
import * as securityService from "@/modules/security/services/security.service";
import { isAccountActive } from "@/modules/security/security.policy";

type SecurityContext = securityService.SecurityContext;

const tokenSubject = (admin: {
  _id: unknown;
  role: string;
  tokenVersion?: number;
}) => ({
  _id: String(admin._id),
  role: admin.role,
  tokenVersion: admin.tokenVersion ?? 0,
});

const issueTokens = (admin: {
  _id: unknown;
  role: string;
  tokenVersion?: number;
}) => {
  const subject = tokenSubject(admin);
  return {
    accessToken: generateAccessToken(subject),
    refreshToken: generateRefreshToken(subject),
  };
};

const authResponse = (
  admin: IAdmin,
  accessToken: string,
  refreshToken: string,
) => ({
  token: accessToken,
  id: admin._id,
  name: admin.name,
  email: admin.email,
  role: admin.role,
  refreshToken,
});

export const login = async (
  email: string,
  password: string,
  context?: SecurityContext,
) => {
  await securityService.assertLoginAllowed("admin", email, context);

  const user = await adminRepository.findByEmail(email);
  const passwordMatches = user
    ? await user.matchPassword(password)
    : await verifyDummyPassword(password);

  if (!user || !passwordMatches) {
    await securityService.recordLoginFailure("admin", email, context, {
      accountId: user ? String(user._id) : undefined,
      email: user?.email ?? email,
    });
    throw new AppError("Invalid email or password", 401);
  }

  if (!isAccountActive(user)) {
    await securityService.logSecurityEvent({
      scope: "admin",
      event: "login_failure",
      accountId: String(user._id),
      email: user.email,
      metadata: { reason: "inactive" },
      context,
    });
    throw new AppError("Account is disabled", 403, "ACCOUNT_DISABLED");
  }

  await securityService.clearLoginFailures("admin", email);

  const { accessToken, refreshToken } = issueTokens(user);

  user.refreshToken = hashToken(refreshToken);
  await user.save();

  await securityService.logSecurityEvent({
    scope: "admin",
    event: "login_success",
    accountId: String(user._id),
    email: user.email,
    metadata: { role: user.role },
    context,
  });

  return authResponse(user, accessToken, refreshToken);
};

export const forgotPassword = async (email: string) => {
  const user = await adminRepository.findByEmail(email);

  // Never reveal whether an admin email exists.
  if (!user) {
    return { sent: true };
  }

  const resetToken = user.generateResetToken();
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${env.ADMIN_URL}/reset-password?token=${resetToken}`;

  await sendEmail({
    to: user.email,
    subject: "Password Reset Request",
    html: resetPasswordTemplate(user.name, resetUrl),
  });

  return { sent: true };
};

export const resetPassword = async (
  token: string,
  newPassword: string,
  context?: SecurityContext,
) => {
  const resetPasswordToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const user = await adminRepository.findOne({
    resetPasswordToken,
    resetPasswordExpires: { $gt: Date.now() },
  });

  if (!user) {
    throw new AppError("Invalid or expired reset token", 400);
  }

  const nextVersion = (user.tokenVersion ?? 0) + 1;
  const { accessToken, refreshToken } = issueTokens({
    _id: user._id,
    role: user.role,
    tokenVersion: nextVersion,
  });

  user.tokenVersion = nextVersion;
  user.password = newPassword;
  user.refreshToken = hashToken(refreshToken);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;

  await user.save();

  await securityService.logSecurityEvent({
    scope: "admin",
    event: "password_reset",
    accountId: String(user._id),
    email: user.email,
    context,
  });
  await securityService.logSecurityEvent({
    scope: "admin",
    event: "sessions_revoked",
    accountId: String(user._id),
    email: user.email,
    metadata: { reason: "password_reset" },
    context,
  });

  return authResponse(user, accessToken, refreshToken);
};

export const updatePassword = async (
  adminId: string,
  currentPassword: string,
  newPassword: string,
  context?: SecurityContext,
) => {
  const admin = await adminRepository.findById(adminId);

  if (!admin) {
    throw new AppError("Admin not found", 404);
  }

  const matches = await admin.matchPassword(currentPassword);
  if (!matches) {
    throw new AppError("Current password is incorrect", 400);
  }

  admin.tokenVersion = (admin.tokenVersion ?? 0) + 1;
  admin.password = newPassword;
  admin.refreshToken = undefined;

  await admin.save();

  await securityService.logSecurityEvent({
    scope: "admin",
    event: "password_changed",
    accountId: String(admin._id),
    email: admin.email,
    context,
  });
  await securityService.logSecurityEvent({
    scope: "admin",
    event: "sessions_revoked",
    accountId: String(admin._id),
    email: admin.email,
    metadata: { reason: "password_changed" },
    context,
  });

  return { updated: true };
};

type AdminProfileUpdate = Partial<Pick<IAdmin, "name" | "phone">>;

export const editProfile = async (
  userId: string,
  updates: AdminProfileUpdate,
) => {
  const allowedFields = ["name", "phone"] as const;
  const sanitized: AdminProfileUpdate = {};

  for (const field of allowedFields) {
    if (updates[field] !== undefined) sanitized[field] = updates[field];
  }

  const user = await adminRepository.findByIdAndUpdate(
    userId,
    sanitized,
    adminRepository.ADMIN_SAFE_SELECT,
  );

  if (!user) {
    throw new AppError("Admin not found", 404);
  }

  return user;
};

export const getProfile = async (userId: string) => {
  const user = await adminRepository.findById(
    userId,
    adminRepository.ADMIN_SAFE_SELECT,
  );

  if (!user) {
    throw new AppError("Admin not found", 404);
  }

  return user;
};
