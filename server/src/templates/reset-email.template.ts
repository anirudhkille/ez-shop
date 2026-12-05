import { emailLayout } from "./email-layout";

export const resetPasswordTemplate = (name: string, resetUrl: string) =>
  emailLayout({
    heading: "Reset your EZ Shop password",
    name,
    intro:
      "We received a request to reset your password for your <strong>EZ Shop</strong> account.",
    ctaUrl: resetUrl,
    ctaLabel: "Reset password",
    closing:
      "This link is valid for <strong>10 minutes</strong>. If you did not request a password reset, please ignore this email.",
    preheader: "Reset your EZ Shop password",
  });
