import {
  renderReturnItems,
  renderReturnTotal,
  returnEmailShell,
  type ReturnEmailItem,
} from "@/templates/return-email.shared";

export interface ReturnRequestedTemplateData {
  id: string;
  orderId: string;
  name?: string;
  items: ReturnEmailItem[];
  refundTotal: number;
  shippingReimbursement?: number;
}

export const returnRequestedTemplate = (
  data: ReturnRequestedTemplateData,
  returnUrl: string,
): string =>
  returnEmailShell({
    heading: "We received your return request",
    name: data.name,
    intro: `We have received your return request <strong>#${data.id}</strong> for order <strong>#${data.orderId}</strong>. Our team will review it shortly.`,
    body: `
      <table role="presentation" style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        ${renderReturnItems(data.items, { showRefund: true })}
      </table>
      <table role="presentation" style="width: 100%; border-collapse: collapse; margin-top: 16px;">
        ${renderReturnTotal([
          ...(data.shippingReimbursement
            ? [
                {
                  label: "Shipping reimbursement",
                  value: data.shippingReimbursement,
                },
              ]
            : []),
          {
            label: "Estimated refund",
            value: data.refundTotal,
            emphasis: true,
          },
        ])}
      </table>
      <p style="color: #707072; font-size: 13px; line-height: 1.6; margin-top: 10px;">
        This is an estimate. The final refund is recalculated when the return is approved.
      </p>`,
    ctaUrl: returnUrl,
    ctaLabel: "View your return",
    closing:
      "Please keep the items in the condition described in your request until we confirm the next steps.",
  });
