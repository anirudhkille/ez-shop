import { emailLayout, emailSectionLabel, escapeHtml } from "./email-layout";

interface TemplateItem {
  name: string;
  quantity: number;
  price: number;
  size?: string;
}

interface TemplateOrder {
  id: string;
  name?: string;
  items: TemplateItem[];
  subtotal: number;
  discount?: number;
  couponCode?: string;
  deliveryCharge?: number;
  total: number;
  deliveryMethod?: string;
  paymentType?: string;
  address?: {
    name?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
    phone?: string;
  };
}

const rupee = (value: number) => `\u20b9${Number(value ?? 0).toFixed(2)}`;

const row = (label: string, value: string, emphasis = false) => `
        <tr>
          <td style="padding: 6px 0; color: ${emphasis ? "#111111" : "#707072"}; font-size: ${emphasis ? "17px" : "14px"}; ${emphasis ? "font-weight: 700;" : ""}">${label}</td>
          <td style="padding: 6px 0; text-align: right; color: ${emphasis ? "#111111" : "#707072"}; font-size: ${emphasis ? "17px" : "14px"}; ${emphasis ? "font-weight: 700;" : ""}">${value}</td>
        </tr>`;

const renderItems = (items: TemplateItem[]) =>
  items
    .map(
      (item) => `
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #e5e5e5; color: #111111; font-size: 14px;">
              ${escapeHtml(item.name)}${item.size ? ` <span style="color: #707072;">(Size ${escapeHtml(item.size)})</span>` : ""}
              <span style="color: #707072;"> &times; ${item.quantity}</span>
            </td>
            <td style="padding: 12px 0; border-bottom: 1px solid #e5e5e5; text-align: right; color: #111111; font-size: 14px;">
              ${rupee(item.price * item.quantity)}
            </td>
          </tr>`,
    )
    .join("");

const renderAddress = (address?: TemplateOrder["address"]) => {
  if (!address) return "";

  return `
      <div style="margin-top: 24px;">
        ${emailSectionLabel("Shipping address")}
        <p style="color: #39393b; font-size: 14px; line-height: 1.7; margin: 0;">
          ${escapeHtml(address.name ?? "")}<br>
          ${escapeHtml(address.addressLine1 ?? "")}${
            address.addressLine2 ? `, ${escapeHtml(address.addressLine2)}` : ""
          }<br>
          ${escapeHtml(address.city ?? "")}, ${escapeHtml(address.state ?? "")} ${escapeHtml(address.zipCode ?? "")}<br>
          ${escapeHtml(address.country ?? "")}
        </p>
      </div>`;
};

const renderTotals = (order: TemplateOrder) => {
  const discount = order.discount
    ? row(
        `Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ""}`,
        `- ${rupee(order.discount)}`,
      )
    : "";
  const delivery = order.deliveryCharge
    ? row(
        `Delivery (${escapeHtml(order.deliveryMethod ?? "standard")})`,
        rupee(order.deliveryCharge),
      )
    : "";

  return `${row("Subtotal", rupee(order.subtotal))}${discount}${delivery}${row(
    "Total",
    rupee(order.total),
    true,
  )}`;
};

const renderPaymentNote = (paymentType?: string) => {
  if (!paymentType) return "";

  return `<p style="color: #707072; font-size: 13px; line-height: 1.6; margin: 10px 0 0;">Paying by ${
    paymentType === "cod" ? "cash on delivery" : "card"
  }.</p>`;
};

export const orderConfirmationTemplate = (
  order: TemplateOrder,
  trackUrl: string,
) => {
  const body = `
      ${emailSectionLabel("Your items")}
      <table role="presentation" style="width: 100%; border-collapse: collapse;">
        ${renderItems(order.items)}
      </table>

      <table role="presentation" style="width: 100%; border-collapse: collapse; margin-top: 16px;">
        ${renderTotals(order)}
      </table>

      ${renderPaymentNote(order.paymentType)}

      ${renderAddress(order.address)}`;

  return emailLayout({
    heading: "Thanks for your order",
    name: order.name,
    intro: `We have received your order. Your order number is <strong>#${escapeHtml(order.id)}</strong>.`,
    body,
    ctaUrl: trackUrl,
    ctaLabel: "Track your order",
    preheader: `Order #${order.id} confirmed`,
  });
};
