import type {
  IReturnItem,
  IReturnRefund,
  ReturnStatus,
} from "@/modules/return/return.model";

type Plain = Record<string, unknown>;

const plain = (value: unknown): Plain => {
  if (
    value &&
    typeof value === "object" &&
    typeof (value as { toObject?: unknown }).toObject === "function"
  ) {
    return (value as { toObject: () => Plain }).toObject();
  }

  return (value ?? {}) as Plain;
};

const asRecord = (value: unknown): Plain =>
  value && typeof value === "object" ? (value as Plain) : {};

const idOf = (value: unknown): string => {
  if (value && typeof value === "object") {
    return String((value as { _id?: unknown })._id ?? "");
  }

  return String(value ?? "");
};

const dateOf = (value: unknown): unknown =>
  value instanceof Date ? value : value;

const toOrderSummary = (order: unknown) => {
  const value = plain(order);

  return {
    _id: idOf(value._id ?? order),
    orderStatus: value.orderStatus,
    paymentType: value.paymentType,
    paymentStatus: value.paymentStatus,
    subtotal: value.subtotal,
    discount: value.discount,
    deliveryCharge: value.deliveryCharge,
    totalAmount: value.totalAmount,
    refundedAmount: value.refundedAmount ?? 0,
    deliveredAt: value.deliveredAt,
    createdAt: value.createdAt,
  };
};

const customerItem = (item: IReturnItem) => ({
  orderLineId: item.orderLineId,
  product: idOf(item.product),
  productName: item.productName,
  productImage: item.productImage,
  variantId: item.variantId,
  size: item.size,
  color: item.color,
  sku: item.sku,
  quantity: item.quantity,
  orderedQuantity: item.orderedQuantity,
  unitPrice: item.unitPrice,
  grossAmount: item.grossAmount,
  allocatedDiscount: item.allocatedDiscount,
  refundAmount: item.refundAmount,
  condition: item.condition,
  reason: item.reason,
  photos: item.photos ?? [],
});

const customerRefund = (refund: IReturnRefund | undefined) =>
  refund
    ? {
        provider: refund.provider,
        method: refund.method,
        amount: refund.amount,
        status: refund.status,
        reference: refund.reference,
        processedAt: refund.processedAt,
      }
    : undefined;

export const toCustomerReturn = (doc: unknown, order?: unknown) => {
  const value = plain(doc);
  const items = (value.items as IReturnItem[] | undefined) ?? [];

  return {
    _id: idOf(value._id),
    order: idOf(value.order),
    status: value.status as ReturnStatus,
    items: items.map(customerItem),
    shippingReimbursement: (value.shippingReimbursement as number) ?? 0,
    refundTotal: (value.refundTotal as number) ?? 0,
    rejectionReason: value.rejectionReason,
    refund: customerRefund(value.refund as IReturnRefund | undefined),
    requestedAt: dateOf(value.requestedAt),
    approvedAt: dateOf(value.approvedAt),
    rejectedAt: dateOf(value.rejectedAt),
    receivedAt: dateOf(value.receivedAt),
    refundedAt: dateOf(value.refundedAt),
    cancelledAt: dateOf(value.cancelledAt),
    createdAt: dateOf(value.createdAt),
    updatedAt: dateOf(value.updatedAt),
    ...(order ? { orderSummary: toOrderSummary(order) } : {}),
  };
};

export const toCustomerSummary = (doc: unknown) => {
  const value = plain(doc);
  const items = (value.items as IReturnItem[] | undefined) ?? [];
  const first = items[0];

  return {
    _id: idOf(value._id),
    order: idOf(value.order),
    status: value.status as ReturnStatus,
    refundTotal: (value.refundTotal as number) ?? 0,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    requestedAt: dateOf(value.requestedAt),
    refundedAt: dateOf(value.refundedAt),
    createdAt: dateOf(value.createdAt),
    updatedAt: dateOf(value.updatedAt),
    firstItem: first
      ? { productName: first.productName, productImage: first.productImage }
      : undefined,
  };
};

export const toAdminSummary = (doc: unknown) => {
  const value = plain(doc);
  const items = (value.items as IReturnItem[] | undefined) ?? [];
  const order = asRecord(value.order);
  const user = asRecord(value.user);

  return {
    _id: idOf(value._id),
    order: idOf(value.order),
    status: value.status as ReturnStatus,
    refundTotal: (value.refundTotal as number) ?? 0,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    requestedAt: dateOf(value.requestedAt),
    refundedAt: dateOf(value.refundedAt),
    createdAt: dateOf(value.createdAt),
    updatedAt: dateOf(value.updatedAt),
    customer: {
      name: (order.name as string) ?? (user.name as string) ?? undefined,
      email: (order.email as string) ?? (user.email as string) ?? undefined,
      phone: (order.phone as string) ?? (user.phone as string) ?? undefined,
    },
  };
};

export const toAdminReturn = (doc: unknown) => {
  const value = plain(doc);
  const order = value.order;
  const user = value.user;

  return {
    ...value,
    _id: idOf(value._id),
    order:
      order && typeof order === "object"
        ? { ...plain(order), _id: idOf(plain(order)._id) }
        : idOf(order),
    user:
      user && typeof user === "object"
        ? { ...plain(user), _id: idOf(plain(user)._id) }
        : idOf(user),
  };
};
