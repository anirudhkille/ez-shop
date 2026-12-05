import {
  renderReturnItems,
  returnEmailShell,
  type ReturnEmailItem,
} from "@/templates/return-email.shared";

export interface ReturnApprovedTemplateData {
  id: string;
  orderId: string;
  name?: string;
  items: ReturnEmailItem[];
}

export const returnApprovedTemplate = (
  data: ReturnApprovedTemplateData,
  returnUrl: string,
): string =>
  returnEmailShell({
    heading: "Your return is approved",
    name: data.name,
    intro: `Good news: return <strong>#${data.id}</strong> for order <strong>#${data.orderId}</strong> has been approved.`,
    body: `
      <table role="presentation" style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        ${renderReturnItems(data.items)}
      </table>
      <p style="color: #39393b; font-size: 14px; line-height: 1.7; margin-top: 16px;">
        Next steps: pack the approved items securely and follow the return instructions shared by our support team. We do not provide a prepaid return label in this version.
      </p>`,
    ctaUrl: returnUrl,
    ctaLabel: "View your return",
  });
