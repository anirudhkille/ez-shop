import {
  escapeHtml,
  renderReturnItems,
  returnEmailShell,
  type ReturnEmailItem,
} from "@/templates/return-email.shared";

export interface ReturnRejectedTemplateData {
  id: string;
  orderId: string;
  name?: string;
  items: ReturnEmailItem[];
  rejectionReason: string;
}

export const returnRejectedTemplate = (
  data: ReturnRejectedTemplateData,
  returnUrl: string,
): string =>
  returnEmailShell({
    heading: "Your return request was not approved",
    name: data.name,
    intro: `We reviewed return <strong>#${data.id}</strong> for order <strong>#${data.orderId}</strong> and could not approve it.`,
    body: `
      <div style="margin-top: 16px; padding: 16px; background-color: #fff4ec; border: 1px solid #ffd8c2; border-radius: 12px;">
        <p style="color: #8a3300; font-size: 14px; line-height: 1.7; margin: 0;">
          <strong>Reason:</strong> ${escapeHtml(data.rejectionReason)}
        </p>
      </div>
      <table role="presentation" style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        ${renderReturnItems(data.items)}
      </table>`,
    ctaUrl: returnUrl,
    ctaLabel: "View your return",
    closing:
      "If you believe this decision was a mistake, reply to this email and our support team will take another look.",
  });
