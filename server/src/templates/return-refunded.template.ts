import {
  escapeHtml,
  renderReturnItems,
  renderReturnTotal,
  returnEmailShell,
  type ReturnEmailItem,
} from "@/templates/return-email.shared";

export interface ReturnRefundedTemplateData {
  id: string;
  orderId: string;
  name?: string;
  items: ReturnEmailItem[];
  refundTotal: number;
  shippingReimbursement?: number;
  method: string;
  reference?: string;
  cardRefund?: boolean;
}

const methodLabel = (method: string) =>
  method.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());

const referenceNote = (data: ReturnRefundedTemplateData) => {
  if (data.cardRefund) {
    return "Card refunds usually appear within 5\u201310 business days, depending on your bank.";
  }

  const method = methodLabel(data.method);

  return data.reference
    ? `Refunded via ${method}. Reference: ${escapeHtml(data.reference)}.`
    : `Refunded via ${method}.`;
};

export const returnRefundedTemplate = (
  data: ReturnRefundedTemplateData,
  returnUrl: string,
): string =>
  returnEmailShell({
    heading: "Your refund has been processed",
    name: data.name,
    intro: `We have processed the refund for return <strong>#${data.id}</strong> on order <strong>#${data.orderId}</strong>.`,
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
          { label: "Refund total", value: data.refundTotal, emphasis: true },
        ])}
      </table>
      <p style="color: #39393b; font-size: 14px; line-height: 1.7; margin-top: 16px;">
        ${referenceNote(data)}
      </p>`,
    ctaUrl: returnUrl,
    ctaLabel: "View your return",
  });
