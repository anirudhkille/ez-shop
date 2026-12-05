import type {
  TReturnableLine,
  TReturnableOrder,
  TReturnableOrderLine,
} from "../types";

/** V1 advertised return window, inclusive, measured from delivery. */
export const RETURN_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Mirrors the server: `deliveredAt` wins, and legacy delivered orders without
 * it fall back to `updatedAt`.
 */
export const getReturnDeliveryDate = (
  order: Pick<TReturnableOrder, "deliveredAt" | "orderStatus" | "updatedAt">
): string | null => {
  if (order.deliveredAt) return order.deliveredAt;
  if (order.orderStatus === "delivered") return order.updatedAt ?? null;
  return null;
};

export const isReturnEligible = (
  order: TReturnableOrder,
  currentUserId?: string | null,
  now: number = Date.now()
): boolean => {
  if (!currentUserId) return false;
  if (!order.user || String(order.user) !== String(currentUserId)) return false;

  const deliveredAt = getReturnDeliveryDate(order);
  if (!deliveredAt) return false;

  const deliveredTime = Date.parse(deliveredAt);
  if (Number.isNaN(deliveredTime)) return false;

  return now <= deliveredTime + RETURN_WINDOW_DAYS * DAY_MS;
};

const productFor = (line: TReturnableOrderLine) =>
  typeof line.product === "string" ? null : line.product;

/** Builds one return row per order line that still has returnable quantity. */
export const buildReturnableLines = (
  order: TReturnableOrder,
  returnedByLine: Record<string, number> = {}
): TReturnableLine[] =>
  (order.products ?? []).flatMap((line) => {
    if (!line._id) return [];

    const product = productFor(line);
    const remainingQuantity = Math.max(
      0,
      line.quantity - (returnedByLine[line._id] ?? 0)
    );

    return [
      {
        orderLineId: line._id,
        productName: product?.name ?? "Product",
        productImage: product?.image,
        variantId: line.variantId,
        size: line.size,
        unitPrice: line.price,
        orderedQuantity: line.quantity,
        remainingQuantity,
      },
    ];
  });

export type TReturnSelection = {
  orderLineId: string;
  quantity: number;
};

export type TRefundEstimate = {
  lines: Record<string, number>;
  total: number;
};

const roundPaise = (value: number) => Math.round(value * 100);

/**
 * Client-side display estimate only. The server recomputes every amount from
 * the order on submit; the modal must label this value as an estimate.
 */
export const estimateRefund = (
  lines: TReturnableLine[],
  selections: TReturnSelection[],
  subtotal: number,
  discount: number
): TRefundEstimate => {
  const priceByLine = new Map(
    lines.map((line) => [line.orderLineId, roundPaise(line.unitPrice)])
  );

  const rows = selections.flatMap((selection) => {
    const unitPaise = priceByLine.get(selection.orderLineId);
    if (unitPaise === undefined || selection.quantity < 1) return [];

    return [
      {
        orderLineId: selection.orderLineId,
        grossPaise: unitPaise * selection.quantity,
      },
    ];
  });

  if (!rows.length) return { lines: {}, total: 0 };

  const requestGrossPaise = rows.reduce((sum, row) => sum + row.grossPaise, 0);
  const subtotalPaise = Math.max(0, roundPaise(subtotal));
  const discountPaise = Math.min(
    Math.max(0, roundPaise(discount)),
    subtotalPaise
  );

  const requestDiscountPaise =
    subtotalPaise > 0 && requestGrossPaise > 0
      ? Math.floor((discountPaise * requestGrossPaise) / subtotalPaise)
      : 0;

  const perLine: Record<string, number> = {};
  let allocatedPaise = 0;
  let totalPaise = 0;

  rows.forEach((row, index) => {
    const isLast = index === rows.length - 1;
    const lineAllocationPaise = isLast
      ? requestDiscountPaise - allocatedPaise
      : Math.floor((requestDiscountPaise * row.grossPaise) / requestGrossPaise);

    allocatedPaise += lineAllocationPaise;

    const refundPaise = row.grossPaise - lineAllocationPaise;
    totalPaise += refundPaise;
    perLine[row.orderLineId] = refundPaise / 100;
  });

  return { lines: perLine, total: totalPaise / 100 };
};
