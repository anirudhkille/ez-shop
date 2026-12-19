import Stripe from "stripe";
import { Types } from "mongoose";

import { logger } from "@/config/logger";
import type { RefundMethod, RefundStatus } from "@/modules/return/return.model";
import type { RefundOrder } from "@/modules/return/return.math";
import {
  assertRefundWithinCap,
  itemsRefundTotal,
  resolveShippingReimbursement,
  toPaise,
  toRupees,
} from "@/modules/return/return.math";
import * as returnRepository from "@/modules/return/return.repository";
import type { ReturnRecord } from "@/modules/return/return.repository";
import {
  returnEmailRecord,
  sendReturnRefundedEmail,
} from "@/modules/return/return.email";
import * as orderRepository from "@/modules/order/order.repository";
import { AppError } from "@/utils/app-error";
import { runInTransaction, type TransactionSession } from "@/utils/transaction";

const MANUAL_REFUND_METHODS: RefundMethod[] = [
  "cash",
  "bank_transfer",
  "upi",
  "store_credit",
  "manual",
];

export interface RefundBody {
  provider: "stripe" | "manual";
  method?: RefundMethod;
  reference?: string;
  notes?: string;
  shippingReimbursement?: number;
}

interface RefundOrderLike {
  paymentType?: string | null;
  paymentStatus?: string | null;
  paymentIntentId?: string | null;
}

export interface StripeRefundLike {
  id: string;
  status: string | null;
  amount: number;
  metadata?: Record<string, string> | null;
}

let stripeClient: Stripe | null = null;

const stripe = (): Stripe => {
  if (stripeClient) return stripeClient;

  const key = process.env.STRIPE_SECRET_KEY;

  if (!key) {
    throw new AppError("Stripe is not configured", 500, "STRIPE_REFUND_FAILED");
  }

  stripeClient = new Stripe(key);

  return stripeClient;
};

export const refundIdempotencyKey = (
  returnId: string,
  attempt: number,
): string => `return-refund:${returnId}:${attempt}`;

export const nextRefundAttempt = (refund?: {
  status?: RefundStatus;
  attempt?: number;
}): number => {
  const attempt = refund?.attempt ?? 0;

  return refund?.status === "failed" ? attempt + 1 : Math.max(1, attempt);
};

export const mapStripeRefundStatus = (status: string | null): RefundStatus => {
  switch (status) {
    case "succeeded":
      return "succeeded";
    case "failed":
    case "canceled":
    case "cancelled":
      return "failed";
    default:
      return "processing";
  }
};

export const isStripeRefundEventType = (type: string): boolean =>
  type === "refund.created" ||
  type === "refund.updated" ||
  type === "refund.failed" ||
  type === "charge.refunded";

export const isRetryableStripeError = (error: unknown): boolean =>
  error instanceof Stripe.errors.StripeConnectionError ||
  (typeof error === "object" &&
    error !== null &&
    (error as { type?: unknown }).type === "StripeConnectionError");

export const buildStripeRefundParams = (
  record: { _id: unknown; order: unknown },
  order: { paymentIntentId?: string | null },
  amountPaise: number,
): Stripe.RefundCreateParams => ({
  payment_intent: String(order.paymentIntentId),
  amount: amountPaise,
  reason: "requested_by_customer",
  metadata: {
    returnId: String(record._id),
    orderId: String(record.order),
  },
});

export const validateRefundRoute = (input: {
  order: RefundOrderLike;
  provider: "stripe" | "manual";
  amount: number;
  method?: RefundMethod;
  reference?: string;
}): "stripe" | "manual" | "zero" => {
  if (toPaise(input.amount) <= 0) return "zero";

  if (input.order.paymentType === "card") {
    if (input.provider !== "stripe") {
      throw new AppError(
        "Card refunds must be created through Stripe",
        400,
        "REFUND_PROVIDER_MISMATCH",
      );
    }

    if (input.order.paymentStatus !== "paid") {
      throw new AppError(
        "The order has not been paid yet",
        400,
        "PAYMENT_NOT_PAID",
      );
    }

    if (!input.order.paymentIntentId) {
      throw new AppError(
        "The order has no payment intent to refund",
        400,
        "PAYMENT_REFERENCE_MISSING",
      );
    }

    return "stripe";
  }

  if (input.provider !== "manual") {
    throw new AppError(
      "Cash-on-delivery refunds must be recorded manually",
      400,
      "REFUND_PROVIDER_MISMATCH",
    );
  }

  if (input.order.paymentStatus !== "paid") {
    throw new AppError(
      "The order has not been paid yet",
      400,
      "PAYMENT_NOT_PAID",
    );
  }

  assertManualRefundInput(input);

  return "manual";
};

export const assertManualRefundInput = (input: {
  method?: RefundMethod;
  reference?: string;
}): void => {
  if (!input.method || !MANUAL_REFUND_METHODS.includes(input.method)) {
    throw new AppError(
      "A valid manual refund method is required",
      400,
      "VALIDATION_ERROR",
    );
  }

  if (
    (input.method === "bank_transfer" || input.method === "upi") &&
    !input.reference?.trim()
  ) {
    throw new AppError(
      "A reference is required for this refund method",
      400,
      "VALIDATION_ERROR",
    );
  }
};

const refundOrderOf = (
  record: ReturnRecord,
  order: {
    subtotal?: number | null;
    discount?: number | null;
    deliveryCharge?: number | null;
    totalAmount?: number | null;
    refundedAmount?: number | null;
    products?: { _id?: unknown; price: number; quantity: number }[];
  },
  refundedAmount: number | null | undefined = order.refundedAmount,
): RefundOrder => ({
  subtotal: order.subtotal,
  discount: order.discount,
  deliveryCharge: order.deliveryCharge,
  totalAmount: order.totalAmount,
  refundedAmount,
  lines: (order.products ?? []).map((line) => ({
    id: String(line._id),
    price: line.price,
    quantity: line.quantity,
  })),
});

const appendEvent = async (
  recordId: string,
  event: Parameters<typeof returnRepository.appendRefundEvent>[1],
  session: TransactionSession = null,
) => {
  await returnRepository.appendRefundEvent(recordId, event, session);
};

/**
 * Rebuilds the order's denormalized refunded amount from the return ledger.
 * The ledger is the source of truth, so a replayed webhook or a retried admin
 * action converges on the same total instead of double-counting. A failure here
 * is surfaced: the caller's retry path must be able to finish the bookkeeping.
 */
const syncOrderRefundedAmount = async (
  orderId: string,
  session: TransactionSession = null,
): Promise<void> => {
  const ledgerTotal = await returnRepository.sumSucceededRefundAmount(
    orderId,
    session,
  );
  await orderRepository.setRefundedAmountAtLeast(orderId, ledgerTotal, session);
};

type RefundEvent = Parameters<typeof returnRepository.appendRefundEvent>[1];
type RefundResult = Parameters<typeof returnRepository.markRefundSucceeded>[1];

interface RecordRefundSuccessInput {
  recordId: string;
  orderId: string;
  result: RefundResult;
  events: RefundEvent[];
  /** Present for webhook replays that repair the order total without re-emailing. */
  repairEvent?: RefundEvent;
  notify?: (updated: ReturnRecord) => Promise<unknown>;
}

const completeRefundSuccess = async (
  recordId: string,
  {
    updated,
    events,
    notify,
    session,
  }: {
    updated: ReturnRecord;
    events: RefundEvent[];
    notify?: (updated: ReturnRecord) => Promise<unknown>;
    session: TransactionSession;
  },
): Promise<boolean> => {
  for (const event of events) {
    await appendEvent(recordId, event, session);
  }

  // Standalone has no transaction to roll back the mark, so keep the old
  // ordering: notify before reconciling in case reconciliation fails.
  let notified = false;
  if (!session && notify) {
    await notify(updated);
    notified = true;
  }

  await syncOrderRefundedAmount(String(updated.order), session);
  return notified;
};

/**
 * Marks the return refunded, appends its ledger events and reconciles the
 * order's refunded amount atomically where transactions are supported. On
 * standalone MongoDB it runs the same steps without a session, keeping the
 * existing email-before-sync retry behaviour unchanged.
 */
const recordRefundSuccess = async ({
  recordId,
  orderId,
  result,
  events,
  repairEvent,
  notify,
}: RecordRefundSuccessInput): Promise<{
  updated: ReturnRecord | null;
  repaired: boolean;
}> => {
  const outcome = await runInTransaction(
    async (session) => {
      const updated = await returnRepository.markRefundSucceeded(
        recordId,
        result,
        session,
      );

      if (updated) {
        const notified = await completeRefundSuccess(recordId, {
          updated,
          events,
          notify,
          session,
        });
        return { updated, repaired: false, notified };
      }

      if (!repairEvent) {
        return { updated: null, repaired: false, notified: false };
      }

      // The refund itself was already recorded, but a previous attempt may
      // have crashed before the order total was reconciled. Reconcile and
      // record the ignored event on every replay.
      await syncOrderRefundedAmount(orderId, session);
      await appendEvent(recordId, repairEvent, session);
      return { updated: null, repaired: true, notified: false };
    },
    { label: "recordRefundSuccess" },
  );

  // Transaction mode defers the email until the commit above succeeds; the
  // standalone path already sent it inside the callback before reconciliation.
  if (outcome.updated && !outcome.notified && notify) {
    await notify(outcome.updated);
  }

  return { updated: outcome.updated, repaired: outcome.repaired };
};

const applyStripeRefund = async (
  record: ReturnRecord,
  order: Parameters<typeof sendReturnRefundedEmail>[0],
  stripeRefund: StripeRefundLike,
  meta: { source: "admin" | "stripe_webhook"; eventId?: string },
): Promise<ReturnRecord> => {
  const status = mapStripeRefundStatus(stripeRefund.status);
  const processedAt = new Date();
  const amount = toRupees(stripeRefund.amount);
  const processedBy = record.refund?.processedBy
    ? String(record.refund.processedBy)
    : undefined;
  const base = {
    provider: "stripe" as const,
    method: "card" as const,
    amount,
    attempt: record.refund?.attempt ?? 1,
    reference: stripeRefund.id,
    processedAt,
    ...(processedBy ? { processedBy } : {}),
  };

  if (status === "succeeded") {
    const { updated } = await recordRefundSuccess({
      recordId: String(record._id),
      orderId: String(record.order),
      result: base,
      notify: (updated) =>
        sendReturnRefundedEmail(order, returnEmailRecord(updated)),
      events: [
        {
          at: processedAt,
          source: meta.source,
          eventId: meta.eventId,
          type: "refund.succeeded",
          provider: "stripe",
          amount,
          status: "succeeded",
          reference: stripeRefund.id,
        },
      ],
      repairEvent: {
        at: processedAt,
        source: meta.source,
        eventId: meta.eventId,
        type: "refund.webhook_ignored",
        provider: "stripe",
        amount,
        status: "succeeded",
        reference: stripeRefund.id,
        note: "Refund was already recorded",
      },
    });

    if (!updated) return record;

    return updated;
  }

  if (status === "processing") {
    const updated = await returnRepository.markRefundProcessing(
      String(record._id),
      base,
    );

    if (!updated) {
      await appendEvent(String(record._id), {
        at: processedAt,
        source: meta.source,
        eventId: meta.eventId,
        type: "refund.webhook_ignored",
        provider: "stripe",
        amount,
        status: "processing",
        reference: stripeRefund.id,
        note: "Refund was already succeeded or the return is no longer received",
      });
      return record;
    }

    await appendEvent(String(record._id), {
      at: processedAt,
      source: meta.source,
      eventId: meta.eventId,
      type: "refund.processing",
      provider: "stripe",
      amount,
      status: "processing",
      reference: stripeRefund.id,
    });

    return updated;
  }

  const updated = await returnRepository.markRefundFailed(String(record._id), {
    ...base,
    note: `Stripe refund ${stripeRefund.status}`,
  });

  if (!updated) {
    await appendEvent(String(record._id), {
      at: processedAt,
      source: meta.source,
      eventId: meta.eventId,
      type: "refund.webhook_ignored",
      provider: "stripe",
      amount,
      status: "failed",
      reference: stripeRefund.id,
      note: "A late failure was ignored because the refund already succeeded",
    });
    return record;
  }

  await appendEvent(String(record._id), {
    at: processedAt,
    source: meta.source,
    eventId: meta.eventId,
    type: "refund.failed",
    provider: "stripe",
    amount,
    status: "failed",
    reference: stripeRefund.id,
    note: `Stripe refund ${stripeRefund.status}`,
  });

  return updated;
};

const zeroRefund = async (
  record: ReturnRecord,
  order: Parameters<typeof sendReturnRefundedEmail>[0],
  adminId: string,
): Promise<ReturnRecord> => {
  const processedAt = new Date();
  const { updated } = await recordRefundSuccess({
    recordId: String(record._id),
    orderId: String(record.order),
    notify: (updated) =>
      sendReturnRefundedEmail(order, returnEmailRecord(updated)),
    result: {
      provider: "manual",
      method: "manual",
      amount: 0,
      attempt: nextRefundAttempt(record.refund),
      processedBy: adminId,
      processedAt,
      note: "Zero-value refund",
      shippingReimbursement: record.shippingReimbursement,
      refundTotal: record.refundTotal,
    },
    events: [
      {
        at: processedAt,
        source: "admin",
        type: "refund.requested",
        provider: "manual",
        amount: 0,
        status: "pending",
        actor: adminId,
      },
      {
        at: processedAt,
        source: "admin",
        type: "refund.succeeded",
        provider: "manual",
        amount: 0,
        status: "succeeded",
        actor: adminId,
        note: "Zero-value refund",
      },
    ],
  });

  if (!updated) {
    throw new AppError(
      "This return has already been refunded",
      409,
      "REFUND_ALREADY_PROCESSED",
    );
  }

  return updated;
};

const manualRefund = async (
  record: ReturnRecord,
  order: Parameters<typeof sendReturnRefundedEmail>[0],
  adminId: string,
  body: RefundBody,
  refundTotal: number,
): Promise<ReturnRecord> => {
  const processedAt = new Date();
  const attempt = nextRefundAttempt(record.refund);
  const { updated } = await recordRefundSuccess({
    recordId: String(record._id),
    orderId: String(record.order),
    notify: (updated) =>
      sendReturnRefundedEmail(order, returnEmailRecord(updated)),
    result: {
      provider: "manual",
      method: body.method!,
      amount: refundTotal,
      attempt,
      reference: body.reference,
      processedBy: adminId,
      processedAt,
      note: body.notes,
      shippingReimbursement: record.shippingReimbursement,
      refundTotal,
    },
    events: [
      {
        at: processedAt,
        source: "admin",
        type: "refund.requested",
        provider: "manual",
        amount: refundTotal,
        status: "pending",
        actor: adminId,
      },
      {
        at: processedAt,
        source: "admin",
        type: "refund.succeeded",
        provider: "manual",
        amount: refundTotal,
        status: "succeeded",
        reference: body.reference,
        actor: adminId,
        note: body.notes,
      },
    ],
  });

  if (!updated) {
    throw new AppError(
      "This return has already been refunded",
      409,
      "REFUND_ALREADY_PROCESSED",
    );
  }

  return updated;
};

const cardRefund = async (
  record: ReturnRecord,
  order: Parameters<typeof sendReturnRefundedEmail>[0] & {
    paymentIntentId?: string | null;
  },
  adminId: string,
  body: RefundBody,
  refundTotal: number,
): Promise<ReturnRecord> => {
  const attempt = nextRefundAttempt(record.refund);
  const claimed = await returnRepository.claimRefund(String(record._id), {
    provider: "stripe",
    method: "card",
    amount: refundTotal,
    status: "processing",
    attempt,
    shippingReimbursement: record.shippingReimbursement ?? 0,
    refundTotal,
    processedBy: adminId,
    notes: body.notes,
  });

  if (!claimed) {
    const current = await returnRepository.findById(String(record._id));

    if (current?.status === "refunded") {
      throw new AppError(
        "This return has already been refunded",
        409,
        "REFUND_ALREADY_PROCESSED",
      );
    }

    throw new AppError(
      "A refund is already in progress",
      409,
      "REFUND_IN_PROGRESS",
    );
  }

  await appendEvent(String(record._id), {
    at: new Date(),
    source: "admin",
    type: "refund.requested",
    provider: "stripe",
    amount: refundTotal,
    status: "processing",
    actor: adminId,
  });

  try {
    const refund = await stripe().refunds.create(
      buildStripeRefundParams(record, order, toPaise(refundTotal)),
      { idempotencyKey: refundIdempotencyKey(String(record._id), attempt) },
    );

    return await applyStripeRefund(claimed, order, refund, {
      source: "admin",
    });
  } catch (error) {
    const retryable = isRetryableStripeError(error);
    const message = error instanceof Error ? error.message : String(error);
    const processedAt = new Date();

    if (retryable) {
      await returnRepository.updateById(String(record._id), {
        $set: { "refund.status": "pending", "refund.attempt": attempt },
      });
    } else {
      await returnRepository.markRefundFailed(String(record._id), {
        provider: "stripe",
        method: "card",
        amount: refundTotal,
        attempt,
        processedAt,
        note: message.slice(0, 500),
      });
    }

    await appendEvent(String(record._id), {
      at: processedAt,
      source: "admin",
      type: retryable ? "refund.retryable_error" : "refund.failed",
      provider: "stripe",
      amount: refundTotal,
      status: retryable ? "pending" : "failed",
      note: message.slice(0, 500),
      actor: adminId,
    });

    throw new AppError(
      "Stripe could not create the refund; it can be retried",
      502,
      "STRIPE_REFUND_FAILED",
    );
  }
};

export const refundReturnRecord = async (
  returnId: string,
  adminId: string,
  body: RefundBody,
): Promise<ReturnRecord> => {
  const record = await returnRepository.findById(returnId);

  if (!record) {
    throw new AppError("Return not found", 404, "RETURN_NOT_FOUND");
  }

  if (record.status === "refunded" || record.refund?.status === "succeeded") {
    // A previous attempt may have recorded the refund but crashed before the
    // order total was updated. Retrying reconciles that before reporting 409.
    await runInTransaction(
      (session) => syncOrderRefundedAmount(String(record.order), session),
      { label: "syncOrderRefundedAmount" },
    );

    throw new AppError(
      "This return has already been refunded",
      409,
      "REFUND_ALREADY_PROCESSED",
    );
  }

  if (record.refund?.status === "processing") {
    throw new AppError(
      "A refund is already in progress",
      409,
      "REFUND_IN_PROGRESS",
    );
  }

  if (record.status !== "received") {
    throw new AppError(
      "Only a received return can be refunded",
      409,
      "RETURN_STATE_INVALID",
    );
  }

  const order = await orderRepository.findById(String(record.order));

  if (!order) {
    throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
  }

  const shippingReimbursement = resolveShippingReimbursement({
    requested: body.shippingReimbursement ?? record.shippingReimbursement ?? 0,
    reasons: record.items.map((item) => item.reason),
    deliveryCharge: order.deliveryCharge,
  });
  const refundTotal = toRupees(
    toPaise(itemsRefundTotal(record.items)) + toPaise(shippingReimbursement),
  );

  const ledgerRefunded = await returnRepository.sumSucceededRefundAmount(
    String(record.order),
  );

  assertRefundWithinCap(
    refundOrderOf(
      record,
      order,
      Math.max(order.refundedAmount ?? 0, ledgerRefunded),
    ),
    refundTotal,
  );

  const route = validateRefundRoute({
    order,
    provider: body.provider,
    amount: refundTotal,
    method: body.method,
    reference: body.reference,
  });

  const recordWithShipping: ReturnRecord = {
    ...record,
    shippingReimbursement,
    refundTotal,
  };

  if (route === "zero") {
    return zeroRefund(recordWithShipping, order, adminId);
  }

  if (route === "manual") {
    return manualRefund(recordWithShipping, order, adminId, body, refundTotal);
  }

  return cardRefund(recordWithShipping, order, adminId, body, refundTotal);
};

export const reconcileStripeRefundEvent = async (input: {
  eventId: string;
  eventType: string;
  refund: StripeRefundLike;
}): Promise<ReturnRecord | null> => {
  const metadataReturnId = input.refund.metadata?.returnId;
  let record =
    metadataReturnId && Types.ObjectId.isValid(metadataReturnId)
      ? await returnRepository.findById(metadataReturnId)
      : null;

  if (!record) {
    record = await returnRepository.findByRefundReference(input.refund.id);
  }

  if (!record) {
    logger.warn(
      { eventId: input.eventId, refundId: input.refund.id },
      "Stripe refund event skipped: return not found",
    );
    return null;
  }

  const order = await orderRepository.findById(String(record.order));

  if (!order) {
    logger.warn(
      { eventId: input.eventId, returnId: String(record._id) },
      "Stripe refund event skipped: order not found",
    );
    return null;
  }

  return await applyStripeRefund(record, order, input.refund, {
    source: "stripe_webhook",
    eventId: input.eventId,
  });
};
