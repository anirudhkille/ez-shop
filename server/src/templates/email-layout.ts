export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export const emailSectionLabel = (value: string): string =>
  `<p style="margin: 24px 0 8px; color: #707072; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">${escapeHtml(value)}</p>`;

export interface EmailLayoutInput {
  heading: string;
  name?: string;
  intro?: string;
  body?: string;
  ctaUrl?: string;
  ctaLabel?: string;
  closing?: string;
  preheader?: string;
}

const renderHeader = () => `
            <tr>
              <td style="background-color: #111111; padding: 22px 32px;">
                <span style="font-family: ${FONT}; color: #ffffff; font-size: 20px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase;">
                  EZ<span style="color: #FF640A;">SHOP</span>
                </span>
              </td>
            </tr>
            <tr>
              <td style="background-color: #FF640A; font-size: 0; line-height: 0; height: 4px;">&nbsp;</td>
            </tr>`;

const renderCta = (url?: string, label?: string) =>
  url && label
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 28px auto 0;">
        <tr>
          <td style="background-color: #FF640A; border-radius: 999px;">
            <a href="${escapeHtml(url)}" style="display: inline-block; padding: 14px 28px; font-family: ${FONT}; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; border-radius: 999px;">
              ${escapeHtml(label)}
            </a>
          </td>
        </tr>
      </table>`
    : "";

const renderFooter = () => `
            <tr>
              <td style="padding: 22px 32px; background-color: #f5f5f5; border-top: 1px solid #e5e5e5;">
                <p style="margin: 0 0 6px; font-family: ${FONT}; color: #707072; font-size: 12px; line-height: 1.6;">
                  Need help? Reply to this email and our support team will assist you.
                </p>
                <p style="margin: 0; font-family: ${FONT}; color: #9e9ea0; font-size: 11px; line-height: 1.6;">
                  &copy; 2026 EZ Shop. All rights reserved.
                </p>
              </td>
            </tr>`;

export const emailLayout = (input: EmailLayoutInput): string => `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>${escapeHtml(input.heading)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f5f5f5;">
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">
      ${escapeHtml(input.preheader ?? input.heading)}
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f5f5f5;">
      <tr>
        <td align="center" style="padding: 32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; background-color: #ffffff; border: 1px solid #e5e5e5; border-radius: 24px; overflow: hidden;">
            ${renderHeader()}

            <tr>
              <td style="padding: 32px;">
                <h1 style="margin: 0 0 20px; font-family: ${FONT}; color: #111111; font-size: 26px; font-weight: 700; line-height: 1.2;">
                  ${escapeHtml(input.heading)}
                </h1>

                ${
                  input.name
                    ? `<p style="margin: 0 0 16px; font-family: ${FONT}; color: #39393b; font-size: 15px; line-height: 1.6;">
                        Hi <strong>${escapeHtml(input.name)}</strong>,
                      </p>`
                    : ""
                }

                ${
                  input.intro
                    ? `<p style="margin: 0 0 16px; font-family: ${FONT}; color: #39393b; font-size: 15px; line-height: 1.7;">
                        ${input.intro}
                      </p>`
                    : ""
                }

                ${input.body ?? ""}
                ${renderCta(input.ctaUrl, input.ctaLabel)}

                ${
                  input.closing
                    ? `<p style="margin: 24px 0 0; font-family: ${FONT}; color: #39393b; font-size: 14px; line-height: 1.7;">
                        ${input.closing}
                      </p>`
                    : ""
                }

                <p style="margin: 24px 0 0; font-family: ${FONT}; color: #39393b; font-size: 15px; line-height: 1.7;">
                  Thank you,<br>
                  <strong>EZ Shop</strong>
                </p>
              </td>
            </tr>

            ${renderFooter()}
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
