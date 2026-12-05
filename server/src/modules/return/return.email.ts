import { env } from "@/config/env.config";
import { logger } from "@/config/logger";
import type {
  IReturnItem,
  IReturnRequest,
} from "@/modules/return/return.model";
import * as userRepository from "@/modules/user/user.repository";
import { sendEmail } from "@/services/email.service";
import { returnApprovedTemplate } from "@/templates/return-approved.template";
import { returnRejectedTemplate } from "@/templates/return-rejected.template";
import { returnRefundedTemplate } from "@/templates/return-refunded.template";
import { returnRequestedTemplate } from "@/templates/return-requested.template";
import type { ReturnEmailItem } from "@/templates/return-email.shared";

export interface ReturnEmailOrder {
  id?: string;
  email?: string | null;
  name?: string | null;
  user?: { _id?: unknown; email?: string | null } | string | null;
}

export interface ReturnEmailReturn {
  id: string;
  orderId: string;
  items: IReturnItem[];
  refundTotal: number;
  shippingReimbursement?: number;
  rejectionReason?: string;
  refund?: {
    method?: string;
    provider?: string;
    amount?: number;
    reference?: string;
  };
}

type EmailPayload = { to: string; subject: string; html: string };
type EmailTransport = (payload: EmailPayload) => Promise<unknown>;

const populatedUserEmail = (user: ReturnEmailOrder["user"]): string | null => {
  if (user && typeof user === "object" && typeof user.email === "string") {
    return user.email;
  }

  return null;
};

export const pickReturnRecipient = (
  order: ReturnEmailOrder,
  fallbackUserEmail?: string | null,
): string | null =>
  order.email ?? populatedUserEmail(order.user) ?? fallbackUserEmail ?? null;

const resolveReturnRecipient = async (
  order: ReturnEmailOrder,
): Promise<string | null> => {
  const direct = pickReturnRecipient(order);

  if (direct) return direct;

  const raw = order.user;
  const userId =
    raw && typeof raw === "object" ? String(raw._id ?? "") : String(raw ?? "");

  if (!userId) return null;

  const user = await userRepository.findById(userId, "email");

  return user?.email ?? null;
};

export const sendEmailSafely = async (
  payload: EmailPayload,
  transport: EmailTransport = sendEmail,
): Promise<boolean> => {
  try {
    await transport(payload);
    return true;
  } catch (error) {
    logger.error(
      { error: error instanceof Error ? error.message : String(error) },
      "Return email failed",
    );
    return false;
  }
};

const returnUrl = (id: string) => `${env.CLIENT_URL}/account/returns/${id}`;

const emailItems = (items: IReturnItem[]): ReturnEmailItem[] =>
  items.map((item) => ({
    name: item.productName,
    quantity: item.quantity,
    condition: item.condition,
    reason: item.reason,
    refundAmount: item.refundAmount,
  }));

export const buildReturnRequestedEmail = (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
): Omit<EmailPayload, "to"> => ({
  subject: `Return request #${record.id} received`,
  html: returnRequestedTemplate(
    {
      id: record.id,
      orderId: record.orderId,
      name: order.name ?? undefined,
      items: emailItems(record.items),
      refundTotal: record.refundTotal,
      shippingReimbursement: record.shippingReimbursement,
    },
    returnUrl(record.id),
  ),
});

const buildReturnApprovedEmail = (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
): Omit<EmailPayload, "to"> => ({
  subject: `Return #${record.id} approved`,
  html: returnApprovedTemplate(
    {
      id: record.id,
      orderId: record.orderId,
      name: order.name ?? undefined,
      items: emailItems(record.items),
    },
    returnUrl(record.id),
  ),
});

export const buildReturnRejectedEmail = (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
): Omit<EmailPayload, "to"> => ({
  subject: `Return #${record.id} update`,
  html: returnRejectedTemplate(
    {
      id: record.id,
      orderId: record.orderId,
      name: order.name ?? undefined,
      items: emailItems(record.items),
      rejectionReason: record.rejectionReason ?? "Not specified",
    },
    returnUrl(record.id),
  ),
});

export const buildReturnRefundedEmail = (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
): Omit<EmailPayload, "to"> => {
  const method = record.refund?.method ?? "manual";

  return {
    subject: `Refund processed for return #${record.id}`,
    html: returnRefundedTemplate(
      {
        id: record.id,
        orderId: record.orderId,
        name: order.name ?? undefined,
        items: emailItems(record.items),
        refundTotal: record.refund?.amount ?? record.refundTotal,
        shippingReimbursement: record.shippingReimbursement,
        method,
        reference: record.refund?.reference,
        cardRefund: record.refund?.provider === "stripe" || method === "card",
      },
      returnUrl(record.id),
    ),
  };
};

const sendSafely = async (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
  build: (
    order: ReturnEmailOrder,
    record: ReturnEmailReturn,
  ) => Omit<EmailPayload, "to">,
) => {
  try {
    const to = await resolveReturnRecipient(order);

    if (!to) {
      logger.warn(
        { returnId: record.id },
        "Return email skipped: no recipient",
      );
      return false;
    }

    return await sendEmailSafely({ to, ...build(order, record) });
  } catch (error) {
    logger.error(
      {
        returnId: record.id,
        error: error instanceof Error ? error.message : String(error),
      },
      "Return email failed",
    );
    return false;
  }
};

export const sendReturnRequestedEmail = async (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
) => await sendSafely(order, record, buildReturnRequestedEmail);

export const sendReturnApprovedEmail = async (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
) => await sendSafely(order, record, buildReturnApprovedEmail);

export const sendReturnRejectedEmail = async (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
) => await sendSafely(order, record, buildReturnRejectedEmail);

export const sendReturnRefundedEmail = async (
  order: ReturnEmailOrder,
  record: ReturnEmailReturn,
) => await sendSafely(order, record, buildReturnRefundedEmail);

export const returnEmailRecord = (
  record: IReturnRequest & { _id: unknown },
): ReturnEmailReturn => ({
  id: String(record._id),
  orderId: String(record.order),
  items: record.items,
  refundTotal: record.refundTotal,
  shippingReimbursement: record.shippingReimbursement,
  rejectionReason: record.rejectionReason,
  refund: record.refund,
});
