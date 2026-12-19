import { z } from "zod";

import {
  emailSchema,
  loginPasswordSchema,
  nonEmptyString,
  optionalPhoneSchema,
  passwordSchema,
} from "@/validation/common.schema";

export const adminLoginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

export const adminForgotPasswordSchema = z.object({
  email: emailSchema,
});

export const adminResetPasswordSchema = z.object({
  token: nonEmptyString,
  password: passwordSchema,
});

export const adminProfileUpdateSchema = z
  .object({
    name: nonEmptyString.optional(),
    phone: optionalPhoneSchema,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one profile field is required",
  });

export const adminUpdatePasswordSchema = z.object({
  currentPassword: passwordSchema,
  newPassword: passwordSchema,
});
