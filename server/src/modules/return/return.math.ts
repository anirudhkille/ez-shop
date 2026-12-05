import type { ReturnReason } from "@/modules/return/return.model";
import { isDefectiveOrWrong } from "@/modules/return/return.eligibility";
import { AppError } from "@/utils/app-error";

interface RefundOrderLine {
  id: string;
  price: number;
  quantity: number;
}

export interface RefundOrder {
  subtotal?: number | null;
  discount?: number | null;
  deliveryCharge?: number | null;
  totalAmount?: number | null;
  refundedAmount?: number | null;
  lines: RefundOrderLine[];
}

export interface RefundRequestLine {
  orderLineId: string;
  quantity: number;
  reason: ReturnReason;
}

export interface ExistingRefundItem {
  orderLineId: string;
  quantity: number;
  allocatedDiscount: number;
}

interface ComputedRefundItem {
  orderLineId: string;
  quantity: number;
  unitPrice: number;
  grossAmount: number;
  allocatedDiscount: number;
  refundAmount: number;
}

export interface RefundComputation {
  items: ComputedRefundItem[];
  shippingReimbursement: number;
  refundTotal: number;
}

export const toPaise = (rupees: number | null | undefined): number => {
  const value = Number(rupees ?? 0);

  return Number.isFinite(value) ? Math.round(value * 100) : 0;
};

export const toRupees = (paise: number): number => Math.round(paise) / 100;

export const itemsRefundTotal = (items: { refundAmount: number }[]): number =>
  toRupees(items.reduce((sum, item) => sum + toPaise(item.refundAmount), 0));

export const refundableRemaining = (order: RefundOrder): number =>
  toRupees(
    Math.max(
      0,
      toPaise(order.totalAmount) - toPaise(order.refundedAmount ?? 0),
    ),
  );

export const assertRefundWithinCap = (
  order: RefundOrder,
  refundTotal: number,
): void => {
  const amount = toPaise(refundTotal);

  if (amount < 0) {
    throw new AppError(
      "Refund amount cannot be negative",
      400,
      "REFUND_AMOUNT_INVALID",
    );
  }

  if (amount > toPaise(refundableRemaining(order))) {
    throw new AppError(
      "Refund exceeds the remaining captured amount",
      400,
      "REFUND_AMOUNT_INVALID",
    );
  }
};

export const resolveShippingReimbursement = (input: {
  requested: number;
  reasons: ReturnReason[];
  deliveryCharge?: number | null;
}): number => {
  const requested = toPaise(input.requested);

  if (requested <= 0) return 0;

  if (!input.reasons.some(isDefectiveOrWrong)) {
    throw new AppError(
      "Shipping reimbursement is only allowed for defective or wrong items",
      400,
      "REFUND_AMOUNT_INVALID",
    );
  }

  const cap = Math.max(0, toPaise(input.deliveryCharge));

  if (requested > cap) {
    throw new AppError(
      "Shipping reimbursement exceeds the delivery charge",
      400,
      "REFUND_AMOUNT_INVALID",
    );
  }

  return toRupees(requested);
};

const allocateDiscount = (
  discountPaise: number,
  subtotalPaise: number,
  lineGrossPaise: number[],
): number[] => {
  const allocations = lineGrossPaise.map(() => 0);
  const requestGrossPaise = lineGrossPaise.reduce(
    (sum, gross) => sum + gross,
    0,
  );

  if (discountPaise <= 0 || subtotalPaise <= 0 || requestGrossPaise <= 0) {
    return allocations;
  }

  const requestDiscountPaise = Math.floor(
    (discountPaise * requestGrossPaise) / subtotalPaise,
  );

  lineGrossPaise.forEach((gross, index) => {
    allocations[index] = Math.floor(
      (requestDiscountPaise * gross) / requestGrossPaise,
    );
  });

  const remainder =
    requestDiscountPaise - allocations.reduce((sum, value) => sum + value, 0);

  if (allocations.length > 0) {
    allocations[allocations.length - 1] += remainder;
  }

  return allocations;
};

export const computeRefund = (input: {
  order: RefundOrder;
  requestItems: RefundRequestLine[];
  existingItems?: ExistingRefundItem[];
  shippingReimbursement?: number;
  closesOrder?: boolean;
}): RefundComputation => {
  const orderLines = new Map(
    input.order.lines.map((line) => [String(line.id), line]),
  );
  const subtotalPaise = Math.max(0, toPaise(input.order.subtotal));
  const discountPaise = Math.min(
    Math.max(0, toPaise(input.order.discount)),
    subtotalPaise,
  );

  const grossPaise = input.requestItems.map((item) => {
    const line = orderLines.get(item.orderLineId);

    if (!line) {
      throw new AppError(
        "Return line does not belong to the order",
        400,
        "RETURN_LINE_INVALID",
      );
    }

    return toPaise(line.price) * item.quantity;
  });

  const allocations = allocateDiscount(
    discountPaise,
    subtotalPaise,
    grossPaise,
  );

  if (input.closesOrder && allocations.length > 0) {
    const previousAllocations = (input.existingItems ?? []).reduce(
      (sum, item) => sum + toPaise(item.allocatedDiscount),
      0,
    );
    const totalAllocated =
      previousAllocations + allocations.reduce((sum, value) => sum + value, 0);
    const residual = Math.max(0, discountPaise - totalAllocated);

    allocations[allocations.length - 1] += residual;
  }

  const items = input.requestItems.map((item, index) => {
    const line = orderLines.get(item.orderLineId)!;
    const gross = grossPaise[index];
    const allocated = Math.min(allocations[index], gross);

    return {
      orderLineId: item.orderLineId,
      quantity: item.quantity,
      unitPrice: line.price,
      grossAmount: toRupees(gross),
      allocatedDiscount: toRupees(allocated),
      refundAmount: toRupees(gross - allocated),
    };
  });

  const shippingReimbursement = resolveShippingReimbursement({
    requested: input.shippingReimbursement ?? 0,
    reasons: input.requestItems.map((item) => item.reason),
    deliveryCharge: input.order.deliveryCharge,
  });

  return {
    items,
    shippingReimbursement,
    refundTotal: toRupees(
      items.reduce((sum, item) => sum + toPaise(item.refundAmount), 0) +
        toPaise(shippingReimbursement),
    ),
  };
};
