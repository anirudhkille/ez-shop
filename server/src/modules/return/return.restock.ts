import { logger } from "@/config/logger";
import type { ReturnRestockStatus } from "@/modules/return/return.model";
import type { ReturnRecord } from "@/modules/return/return.repository";
import * as returnRepository from "@/modules/return/return.repository";
import { incrementStock } from "@/modules/product/services/product.service";

export interface RestockChoice {
  orderLineId: string;
  restock: boolean;
}

export const summarizeRestockStatus = (
  items: { restock: string }[],
): ReturnRestockStatus => {
  if (items.length === 0) return "done";
  if (items.some((item) => item.restock === "failed")) return "failed";
  if (items.some((item) => item.restock === "pending")) return "partial";
  if (items.every((item) => item.restock === "skipped")) return "skipped";

  return "done";
};

/** Only pending or failed items may be incremented; done/skipped are final. */
export const itemsToRestock = <T extends { restock: string }>(
  items: T[],
): T[] =>
  items.filter(
    (item) => item.restock === "pending" || item.restock === "failed",
  );

/**
 * Restocks only items that are still pending or failed.
 *
 * The increment is written first and carries a dedupe key stored on the product
 * in the same atomic update. If the process dies before the return item is
 * marked done, the retry's increment is a no-op and the claim then finalizes the
 * item. Two concurrent admins also converge on one increment. A skipped item is
 * never touched again.
 */
export const restockReturn = async (
  record: ReturnRecord,
  choices: RestockChoice[] = [],
): Promise<ReturnRestockStatus> => {
  const skip = new Map(
    choices.map((choice) => [choice.orderLineId, choice.restock]),
  );
  const now = new Date();

  for (const item of itemsToRestock(record.items ?? [])) {
    if (item.restock === "done" || item.restock === "skipped") continue;

    if (skip.get(item.orderLineId) === false) {
      await returnRepository.markItemRestock(
        String(record._id),
        item.orderLineId,
        "skipped",
        "Skipped by admin",
        now,
      );
      continue;
    }

    try {
      const [result] = await incrementStock([
        {
          product: item.product,
          variantId: item.variantId,
          size: item.size,
          color: item.color,
          sku: item.sku,
          quantity: item.quantity,
          dedupeKey: `return:${String(record._id)}:${item.orderLineId}`,
        },
      ]);

      if (!result) {
        throw new Error("Stock increment produced no result");
      }

      if (!result.productFound) {
        await returnRepository.markItemRestock(
          String(record._id),
          item.orderLineId,
          "skipped",
          "Product no longer exists",
          now,
        );
        continue;
      }

      await returnRepository.claimItemRestock(
        String(record._id),
        item.orderLineId,
        now,
      );
    } catch (error) {
      logger.error(
        {
          returnId: String(record._id),
          orderLineId: item.orderLineId,
          error: error instanceof Error ? error.message : String(error),
        },
        "Return restock failed",
      );

      await returnRepository.markItemRestock(
        String(record._id),
        item.orderLineId,
        "failed",
        "Restock failed; retry or adjust stock manually",
        now,
      );
    }
  }

  const updated = await returnRepository.findById(String(record._id));
  const status = summarizeRestockStatus(updated?.items ?? []);

  await returnRepository.setRestockStatus(String(record._id), status, now);

  return status;
};
