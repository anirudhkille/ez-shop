import { logger } from "@/config/logger";
import * as cartRepository from "@/modules/cart/cart.repository";
import * as couponService from "@/modules/coupon/coupon.service";
import * as invoiceService from "@/modules/invoice/invoice.service";
import { sendOrderConfirmation } from "@/modules/order/order.email";
import * as orderRepository from "@/modules/order/order.repository";
import {
  claimStock,
  createPricedOrderInTransaction,
  type CreateOrderInput,
} from "@/modules/order/order.intent";
import { runInTransaction } from "@/utils/transaction";

type PlacedOrder = Awaited<
  ReturnType<typeof createPricedOrderInTransaction>
>["order"];

/**
 * A COD order exists before its stock is claimed, so a failed claim must remove
 * that order and return the coupon use it consumed. Without this, the customer
 * sees an error while an unfulfillable order and a burned redemption remain.
 */
const cleanupFailedCODOrder = async (
  orderId: string,
  couponCode?: string,
): Promise<void> => {
  try {
    await orderRepository.deleteById(orderId);
  } catch (error) {
    // Keep the original stock error; log the compensation failure loudly so it
    // can be reconciled instead of retried blindly.
    logger.error(
      { error, orderId },
      "Failed to delete a COD order after a stock claim failure",
    );
  }

  try {
    await couponService.releaseCouponClaim(couponCode);
  } catch (error) {
    logger.error(
      { error, orderId, couponCode },
      "Failed to release a coupon after a COD stock claim failure",
    );
  }
};

/**
 * Places a COD order as one unit when MongoDB supports transactions: order +
 * coupon claim + stock deduction + cart clear + invoice creation commit
 * together, and any failure rolls the whole set back. On standalone MongoDB the
 * flow runs without a session and keeps the explicit compensation cleanup.
 *
 * The confirmation email runs only after commit and never fails the request.
 */
export const placeCODOrderFlow = async (
  input: CreateOrderInput & { cartUserId?: string },
): Promise<PlacedOrder> => {
  let createdOrder: PlacedOrder | null = null;
  let usedTransaction = false;

  const order = await runInTransaction(
    async (session) => {
      usedTransaction = session !== null;

      const { order: created } = await createPricedOrderInTransaction(
        input,
        session,
      );
      createdOrder = created;

      await claimStock(input.lines, session);

      if (input.cartUserId) {
        try {
          await cartRepository.clearProducts(input.cartUserId, session);
        } catch (error) {
          if (session) throw error;
          logger.error(
            { error, orderId: created._id },
            "Failed to clear the cart after placing a COD order",
          );
        }
      }

      try {
        await invoiceService.issueInvoiceForOrder(created, session);
      } catch (error) {
        if (session) throw error;
        logger.error(
          { error, orderId: created._id },
          "Failed to issue the invoice for a COD order",
        );
      }

      return created;
    },
    { label: "placeCODOrder" },
  ).catch(async (error) => {
    // A real transaction rolls the order and coupon claim back on its own.
    // Only the standalone path needs the explicit compensation cleanup.
    if (!usedTransaction && createdOrder) {
      await cleanupFailedCODOrder(String(createdOrder._id), input.couponCode);
    }
    throw error;
  });

  try {
    await sendOrderConfirmation(order._id);
  } catch (error) {
    logger.error(
      { error, orderId: order._id },
      "Failed to send confirmation for a COD order",
    );
  }

  return order;
};
