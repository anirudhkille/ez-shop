import { emailLayout, escapeHtml } from "./email-layout";

export { escapeHtml };

export interface ReturnEmailItem {
  name: string;
  quantity: number;
  condition?: string;
  reason?: string;
  refundAmount?: number;
}

const rupee = (value: number | null | undefined): string =>
  `\u20b9${Number(value ?? 0).toFixed(2)}`;

const label = (value: string) =>
  value.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());

export const renderReturnItems = (
  items: ReturnEmailItem[],
  { showRefund = false }: { showRefund?: boolean } = {},
): string =>
  items
    .map((item) => {
      const detail = [item.condition, item.reason]
        .filter((value): value is string => Boolean(value))
        .map(label)
        .join(" \u00b7 ");

      return `
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #e5e5e5; color: #111111; font-size: 14px;">
              ${escapeHtml(item.name)}
              <span style="color: #707072;"> &times; ${item.quantity}</span>
              ${detail ? `<br><span style="color: #707072; font-size: 12px;">${escapeHtml(detail)}</span>` : ""}
            </td>
            ${
              showRefund
                ? `<td style="padding: 12px 0; border-bottom: 1px solid #e5e5e5; text-align: right; color: #111111; font-size: 14px;">${rupee(item.refundAmount)}</td>`
                : ""
            }
          </tr>`;
    })
    .join("");

export const renderReturnTotal = (
  totals: { label: string; value: number; emphasis?: boolean }[],
): string =>
  totals
    .map(
      (total) => `
        <tr>
          <td style="padding: 6px 0; color: ${total.emphasis ? "#111111" : "#707072"}; font-size: ${total.emphasis ? "17px" : "14px"}; ${total.emphasis ? "font-weight: 700;" : ""}">${escapeHtml(total.label)}</td>
          <td style="padding: 6px 0; text-align: right; color: ${total.emphasis ? "#111111" : "#707072"}; font-size: ${total.emphasis ? "17px" : "14px"}; ${total.emphasis ? "font-weight: 700;" : ""}">${rupee(total.value)}</td>
        </tr>`,
    )
    .join("");

export const returnEmailShell = (input: {
  heading: string;
  name?: string;
  intro: string;
  body?: string;
  ctaUrl: string;
  ctaLabel: string;
  closing?: string;
}): string =>
  emailLayout({
    heading: input.heading,
    name: input.name,
    intro: input.intro,
    body: input.body,
    ctaUrl: input.ctaUrl,
    ctaLabel: input.ctaLabel,
    closing: input.closing,
    preheader: input.heading,
  });
