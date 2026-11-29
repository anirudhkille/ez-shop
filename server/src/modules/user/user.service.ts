import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "@/config/env.config";
import {
  generateAccessToken,
  generateRefreshToken,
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
import { AppError } from "@/utils/app-error";
import * as userRepository from "@/modules/user/user.repository";
import type { IUser } from "@/modules/user/user.model";
import { hashToken } from "@/utils/token-hash";
import { getGoogleAuthURL } from "./user.google";

export {
  deleteUserById,
  getAllUsers,
  getUserAdminDetail,
  getUserById,
} from "./user.admin.service";

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const saveRefreshSession = async (userId: string, refreshToken: string) => {
  await sessionRepository.upsert(
    `refresh:${userId}`,
    hashToken(refreshToken),
    new Date(Date.now() + REFRESH_TTL_MS),
  );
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

  if (data.otp !== otp) {
    throw new AppError("Invalid OTP", 400);
  }

  const newUser = await userRepository.createUser({
    name: data.name,
    email: data.email,
    password: data.password,
    isEmailVerified: true,
  });

  await sessionRepository.deleteByKey(`signup:${email}`);

  const accessToken = generateAccessToken({
    _id: String(newUser._id),
    role: newUser.role,
  });
  const refreshToken = generateRefreshToken({
    _id: String(newUser._id),
    role: newUser.role,
  });

  await saveRefreshSession(String(newUser._id), refreshToken);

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

export const login = async (email: string, password: string) => {
  const user = await userRepository.findByEmail(email);

  if (!user || !(await user.matchPassword(password))) {
    throw new AppError("Invalid email or password", 401);
  }

  const accessToken = generateAccessToken({
    _id: String(user._id),
    role: user.role,
  });
  const refreshToken = generateRefreshToken({
    _id: String(user._id),
    role: user.role,
  });

  await saveRefreshSession(String(user._id), refreshToken);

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

export const resetPassword = async (token: string, newPassword: string) => {
  const sessionKey = resetSessionKey(token);
  const session = await sessionRepository.consumeUnexpired(sessionKey);

  if (!session) {
    throw new AppError("Invalid or expired reset token", 400);
  }

  const user = await userRepository.findById(String(session.value));

  if (!user) {
    throw new AppError("User not found", 404);
  }

  user.password = newPassword;
  await user.save();

  await sessionRepository.deleteByKey(`refresh:${user._id}`);

  return { reset: true };
};

export const getProfile = async (userId: string) => {
  const user = await userRepository.findById(userId, "-password");

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};

export const updatePassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string,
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

  user.password = newPassword;
  await user.save();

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

  const user = await userRepository.findByIdAndUpdate(userId, sanitized);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};

export const refreshToken = async (token: string) => {
  if (!token) {
    throw new AppError("No refresh token", 401);
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
  } catch {
    throw new AppError("Invalid refresh token", 403);
  }

  const userId = String(decoded._id);
  const newRefreshToken = generateRefreshToken(
    decoded as unknown as { _id: string; role: string },
  );
  const newAccessToken = generateAccessToken(
    decoded as unknown as { _id: string; role: string },
  );

  const session = await sessionRepository.rotate(
    `refresh:${userId}`,
    hashToken(token),
    hashToken(newRefreshToken),
    new Date(Date.now() + REFRESH_TTL_MS),
  );

  if (!session) {
    throw new AppError("Refresh token mismatch", 403);
  }

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};

export const logout = async (token: string) => {
  if (token) {
    try {
      const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
      await sessionRepository.consume(`refresh:${decoded._id}`);
    } catch {
      // ignore
    }
  }

  return { loggedOut: true };
};

export const googleAuthURL = (state?: string) => {
  return getGoogleAuthURL(state);
};

export const googleLogin = async (googleUser: {
  email?: string;
  name?: string;
  googleId: string;
  avatar?: string;
}) => {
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
  }

  const accessToken = generateAccessToken({
    _id: String(user._id),
    role: user.role,
  });
  const refreshToken = generateRefreshToken({
    _id: String(user._id),
    role: user.role,
  });

  await saveRefreshSession(String(user._id), refreshToken);

  return { accessToken, refreshToken, user };
};
