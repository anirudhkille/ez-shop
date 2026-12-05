import { emailLayout, escapeHtml } from "./email-layout";

export const verifyEmailTemplate = (email: string, otp: string) =>
  emailLayout({
    heading: "Verify your email address",
    name: email,
    intro:
      "Thank you for signing up for <strong>EZ Shop</strong>. Please use the verification code below to complete your registration.",
    body: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 24px 0;">
        <tr>
          <td align="center">
            <span style="display: inline-block; padding: 16px 28px; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 28px; font-weight: 700; letter-spacing: 0.24em; color: #ffffff; background-color: #111111; border-radius: 16px;">
              ${escapeHtml(otp)}
            </span>
          </td>
        </tr>
      </table>

      <p style="margin: 0 0 12px; color: #39393b; font-size: 14px; line-height: 1.7; text-align: center;">
        This verification code will expire in <strong>10 minutes</strong>.
      </p>
      <p style="margin: 0; color: #39393b; font-size: 14px; line-height: 1.7;">
        If you did not create an account with us, you can safely ignore this email.
      </p>`,
    closing: "Welcome aboard!",
    preheader: "Your EZ Shop verification code",
  });
