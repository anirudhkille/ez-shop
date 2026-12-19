import { logger } from "@/config/logger";
import { AppError } from "@/utils/app-error";
import * as cartRepository from "@/modules/cart/cart.repository";
import * as couponService from "@/modules/coupon/coupon.service";
import * as invoiceService from "@/modules/invoice/invoice.service";
import * as orderRepository from "@/modules/order/order.repository";
import { claimStockForOrder } from "@/modules/order/order.intent";
import { sendOrderConfirmation } from "@/modules/order/order.email";
import { runInTransaction, type TransactionSession } from "@/utils/transaction";

type PaidOrder = NonNullable<
  Awaited<ReturnType<typeof orderRepository.findById>>
>;

/**
 * Claims stock once. Both Stripe events can arrive together, so the database
 * picks the winner; a failed deduction releases the claim so a retry can finish
 * the work instead of permanently skipping it.
 *
 * Inside a transaction, a non-conflict failure aborts and rolls the claim back
 * automatically, so the explicit release compensation only runs on standalone.
 */
const settleStock = async (
  order: PaidOrder,
  session: TransactionSession,
): Promise<"ok" | "conflict"> => {
  const orderId = String(order._id);

  if (!(await orderRepository.claimStockFlag(orderId, session))) return "ok";

  try {
    await claimStockForOrder(order.products, session);
    return "ok";
  } catch (error) {
    // Availability failures are permanent: retrying the webhook cannot create
    // stock. Record the conflict and stop; transient failures still retry.
    if (error instanceof AppError && error.statusCode === 400) {
      await orderRepository.markStockConflict(orderId, session);
      logger.error(
        { error, orderId },
        "Captured payment could not reserve stock; manual review required",
      );
      return "conflict";
    }

    if (!session) {
      await orderRepository.releaseStockFlag(orderId);
    }
    throw error;
  }
};

/**
 * Claims the confirmation flag and issues the invoice. The email itself runs
 * after commit. `issueInvoiceForOrder` is idempotent, so releasing the flag
 * after a standalone failure is safe to retry.
 */
const settleConfirmation = async (
  order: PaidOrder,
  session: TransactionSession,
): Promise<boolean> => {
  const orderId = String(order._id);

  if (!(await orderRepository.claimConfirmationFlag(orderId, session))) {
    return false;
  }

  try {
    await invoiceService.issueInvoiceForOrder(order, session);
    return true;
  } catch (error) {
    if (!session) {
      await orderRepository.releaseConfirmationFlag(orderId);
    }
    throw error;
  }
};

type SettlementOutcome =
  | { kind: "skip" }
  | { kind: "stock-conflict" }
  | { kind: "settled"; orderId: string; sendConfirmation: boolean };

/** Only the Stripe webhook settles a card sale; flags make retries safe. */
export const markOrderPaid = async (
  orderId: string,
  paymentIntentId?: string | null,
) => {
  const outcome: SettlementOutcome = await runInTransaction(
    async (session) => {
      const order = await orderRepository.findById(orderId, session);

      if (!order || order.stockConflict) return { kind: "skip" as const };

      if (
        order.paymentStatus !== "paid" ||
        (paymentIntentId && order.paymentIntentId !== paymentIntentId)
      ) {
        order.paymentStatus = "paid";

        if (paymentIntentId) {
          order.paymentIntentId = paymentIntentId;
        }

        await order.save(session ? { session } : {});
      }

      if ((await settleStock(order, session)) === "conflict") {
        return { kind: "stock-conflict" as const };
      }

      if (order.user) {
        await cartRepository.clearProducts(String(order.user), session);
      }

      const confirmationClaimed = await settleConfirmation(order, session);

      return {
        kind: "settled" as const,
        orderId: String(order._id),
        sendConfirmation: confirmationClaimed,
      };
    },
    { label: "markOrderPaid" },
  );

  if (outcome.kind === "settled" && outcome.sendConfirmation) {
    try {
      await sendOrderConfirmation(outcome.orderId);
    } catch (error) {
      logger.error(
        { error, orderId: outcome.orderId },
        "Failed to send order confirmation after payment settlement",
      );
    }
  }
};

/** Abandoned or refused payment: no stock was claimed, so only state changes. */
export const markOrderPaymentFailed = async (orderId: string) => {
  // Only a pending order transitions, so the coupon is released exactly once
  // even when Stripe repeats the failure event.
  const failed = await orderRepository.markPaymentFailedIfNotPaid(orderId);
  const code = failed?.coupon?.code;

  if (!code) return;

  try {
    await couponService.releaseCouponClaim(code);
  } catch (error) {
    logger.error(
      {
        orderId,
        code,
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to release coupon after a failed payment",
    );
  }
};
