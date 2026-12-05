import type { QueryFilter } from "mongoose";
import { Types } from "mongoose";

import { env } from "@/config/env.config";
import * as orderRepository from "@/modules/order/order.repository";
import type {
  IReturnItem,
  IReturnRequest,
  ReturnCondition,
  ReturnReason,
  ReturnStatus,
} from "@/modules/return/return.model";
import * as returnRepository from "@/modules/return/return.repository";
import type { ReturnRecord } from "@/modules/return/return.repository";
import {
  checkReturnEligibility,
  checkReturnQuantity,
  closesOrder,
  idOf,
  isReturnOwner,
  returnedQuantityByLine,
} from "@/modules/return/return.eligibility";
import { computeRefund, type RefundOrder } from "@/modules/return/return.math";
import {
  assertPhotoLimit,
  assertPhotoUrls,
  assertReturnItemsPresent,
  assertUniqueOrderLines,
  assertNoDuplicateRestockChoices,
} from "@/modules/return/return.schema";
import {
  returnEmailRecord,
  sendReturnApprovedEmail,
  sendReturnRejectedEmail,
  sendReturnRequestedEmail,
} from "@/modules/return/return.email";
import {
  refundReturnRecord,
  type RefundBody,
} from "@/modules/return/return.refund";
import {
  restockReturn,
  type RestockChoice,
} from "@/modules/return/return.restock";
import {
  toAdminReturn,
  toAdminSummary,
  toCustomerReturn,
  toCustomerSummary,
} from "@/modules/return/return.presenter";
import {
  assertTransition,
  canTransition,
  transitionFields,
} from "@/modules/return/return.status";
import { AppError } from "@/utils/app-error";
import { uploadToR2 } from "@/utils/upload-to-r2";

type Query = {
  status?: ReturnStatus;
  orderId?: string;
  search?: string;
  from?: Date;
  to?: Date;
};

type CreateReturnItemInput = {
  orderLineId: string;
  quantity: number;
  condition: ReturnCondition;
  reason: ReturnReason;
  photos?: string[];
};

type CreateReturnBody = {
  orderId: string;
  idempotencyKey?: string;
  items: CreateReturnItemInput[];
};

type AdminStatusBody = {
  status: "approved" | "rejected" | "received" | "cancelled";
  adminNotes?: string;
  rejectionReason?: string;
  items?: RestockChoice[];
};

type PopulatedOrder = NonNullable<
  Awaited<ReturnType<typeof orderRepository.findByIdForReturn>>
>;

type PopulatedLine = PopulatedOrder["products"][number];

const paginate = (total: number, page: number, limit: number) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

const orderRefundShape = (order: PopulatedOrder): RefundOrder => ({
  subtotal: order.subtotal,
  discount: order.discount,
  deliveryCharge: order.deliveryCharge,
  totalAmount: order.totalAmount,
  refundedAmount: order.refundedAmount,
  lines: order.products.map((line) => ({
    id: String(line._id),
    price: line.price,
    quantity: line.quantity,
  })),
});

const ensureOwnedReturn = async (id: string, userId: string) => {
  const record = await returnRepository.findById(id);

  if (!record) {
    throw new AppError("Return not found", 404, "RETURN_NOT_FOUND");
  }

  if (!isReturnOwner(record.user, userId)) {
    throw new AppError("Access denied", 403, "RETURN_FORBIDDEN");
  }

  return record;
};

const ensureCreateAccess = (
  order: { user?: unknown },
  userId: string,
): void => {
  if (!order.user) {
    throw new AppError(
      "Guest orders cannot open a return",
      400,
      "GUEST_RETURN_UNSUPPORTED",
    );
  }

  if (idOf(order.user) !== String(userId)) {
    throw new AppError("Access denied", 403, "RETURN_FORBIDDEN");
  }
};

const adminDetail = async (id: string) => {
  const record = await returnRepository.findByIdWithRefs(id);

  if (!record) {
    throw new AppError("Return not found", 404, "RETURN_NOT_FOUND");
  }

  return toAdminReturn(record);
};

const customerDetail = async (record: ReturnRecord) => {
  const order = await orderRepository.findByIdForReturn(String(record.order));

  return toCustomerReturn(record, order);
};

const productOf = (line: PopulatedLine): Record<string, unknown> | null => {
  const product = line.product;

  return product && typeof product === "object"
    ? (product as unknown as Record<string, unknown>)
    : null;
};

const snapshotItem = (
  line: PopulatedLine,
  input: CreateReturnItemInput,
  computed: {
    grossAmount: number;
    allocatedDiscount: number;
    refundAmount: number;
  },
): IReturnItem => {
  const product = productOf(line);
  const variants =
    (product?.variants as
      | {
          _id?: unknown;
          color?: string;
          sizes?: { size: string; sku?: string }[];
        }[]
      | undefined) ?? [];
  const variantMatch = variants.find(
    (candidate) => String(candidate._id) === line.variantId,
  );
  const sizeObj = variantMatch?.sizes?.find(
    (entry) => entry.size === line.size,
  );

  return {
    orderLineId: String(line._id),
    product: String(product?._id ?? line.product ?? ""),
    productName: String(product?.name ?? "Product"),
    ...(typeof product?.image === "string"
      ? { productImage: product.image }
      : {}),
    ...(line.variantId ? { variantId: line.variantId } : {}),
    ...(line.size ? { size: line.size } : {}),
    ...(variantMatch?.color ? { color: variantMatch.color } : {}),
    ...(sizeObj?.sku ? { sku: sizeObj.sku } : {}),
    quantity: input.quantity,
    orderedQuantity: line.quantity,
    unitPrice: line.price,
    grossAmount: computed.grossAmount,
    allocatedDiscount: computed.allocatedDiscount,
    refundAmount: computed.refundAmount,
    condition: input.condition,
    reason: input.reason,
    photos: input.photos ?? [],
    restock: "pending",
  };
};

const createInLock = async (
  order: PopulatedOrder,
  userId: string,
  body: CreateReturnBody,
): Promise<ReturnRecord> => {
  const accounting = await returnRepository.findByOrderForAccounting(
    String(order._id),
  );
  const returned = returnedQuantityByLine(
    accounting.map((record) => ({
      status: record.status,
      items: record.items,
    })),
  );
  const existingItems = accounting.flatMap((record) =>
    record.items.map((item) => ({
      orderLineId: item.orderLineId,
      quantity: item.quantity,
      allocatedDiscount: item.allocatedDiscount,
    })),
  );
  const lines = new Map(order.products.map((line) => [String(line._id), line]));

  assertReturnItemsPresent(body.items);
  assertUniqueOrderLines(body.items);

  for (const item of body.items) {
    const line = lines.get(item.orderLineId);

    if (!line) {
      throw new AppError(
        "Return line does not belong to the order",
        400,
        "RETURN_LINE_INVALID",
      );
    }

    const failure = checkReturnQuantity(
      line.quantity,
      returned.get(item.orderLineId) ?? 0,
      item.quantity,
    );

    if (failure) {
      throw new AppError(
        failure === "RETURN_QUANTITY_EXCEEDED"
          ? "Returned quantity exceeds the ordered quantity"
          : "Quantity is not valid for this line",
        failure === "RETURN_QUANTITY_EXCEEDED" ? 409 : 400,
        failure,
      );
    }
  }

  const orderLines = order.products.map((line) => ({
    orderLineId: String(line._id),
    quantity: line.quantity,
  }));
  const computation = computeRefund({
    order: orderRefundShape(order),
    requestItems: body.items,
    existingItems,
    closesOrder: closesOrder(orderLines, returned, body.items),
  });

  const record = await returnRepository.create({
    order: String(order._id),
    user: userId,
    status: "requested",
    items: body.items.map((item, index) =>
      snapshotItem(
        lines.get(item.orderLineId)!,
        item,
        computation.items[index],
      ),
    ),
    shippingReimbursement: computation.shippingReimbursement,
    refundTotal: computation.refundTotal,
    requestedAt: new Date(),
    restockStatus: "pending",
    ...(body.idempotencyKey ? { idempotencyKey: body.idempotencyKey } : {}),
  });

  await sendReturnRequestedEmail(order, returnEmailRecord(record));

  return record as unknown as ReturnRecord;
};

export const createReturn = async (userId: string, body: CreateReturnBody) => {
  assertPhotoLimit(body.items);
  assertPhotoUrls(body.items, env.R2_PUBLIC_URL);

  if (body.idempotencyKey) {
    const existing = await returnRepository.findByIdempotencyKey(
      body.idempotencyKey,
    );

    if (existing) {
      if (
        idOf(existing.user) !== String(userId) ||
        idOf(existing.order) !== body.orderId
      ) {
        throw new AppError(
          "This return request has already been submitted",
          409,
          "RETURN_ALREADY_ACTIVE",
        );
      }

      return toCustomerReturn(existing);
    }
  }

  const order = await orderRepository.findByIdForReturn(body.orderId);

  if (!order) {
    throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
  }

  ensureCreateAccess(order, userId);

  const eligibility = checkReturnEligibility(order);
  if (!eligibility.eligible) {
    throw new AppError(
      eligibility.code === "RETURN_WINDOW_CLOSED"
        ? "The 30-day return window has closed"
        : "This order is not eligible for a return",
      400,
      eligibility.code,
    );
  }

  const now = new Date();
  const lease = new Date(now.getTime() + 60_000);
  const locked = await orderRepository.acquireReturnLock(
    String(order._id),
    lease,
    now,
  );

  if (!locked) {
    throw new AppError(
      "A return request is already being processed for this order",
      409,
      "RETURN_ALREADY_ACTIVE",
    );
  }

  try {
    const fresh = await orderRepository.findByIdForReturn(body.orderId);

    if (!fresh) {
      throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
    }

    ensureCreateAccess(fresh, userId);

    const freshEligibility = checkReturnEligibility(fresh);

    if (!freshEligibility.eligible) {
      throw new AppError(
        freshEligibility.code === "RETURN_WINDOW_CLOSED"
          ? "The 30-day return window has closed"
          : "This order is not eligible for a return",
        400,
        freshEligibility.code,
      );
    }

    return toCustomerReturn(await createInLock(fresh, userId, body), fresh);
  } finally {
    await orderRepository.releaseReturnLock(String(order._id), lease);
  }
};

export const getMyReturns = async (
  userId: string,
  limit: number,
  page: number,
  query: Query = {},
) => {
  const filter: QueryFilter<IReturnRequest> = {};

  if (query.status) filter.status = query.status;
  if (query.orderId) filter.order = query.orderId;

  const [records, total] = await Promise.all([
    returnRepository.findByUser(userId, (page - 1) * limit, limit, filter),
    returnRepository.countByUser(userId, filter),
  ]);

  return {
    items: records.map(toCustomerSummary),
    pagination: paginate(total, page, limit),
  };
};

export const getMyReturn = async (id: string, userId: string) => {
  const record = await ensureOwnedReturn(id, userId);

  return customerDetail(record);
};

export const cancelMyReturn = async (id: string, userId: string) => {
  await ensureOwnedReturn(id, userId);
  const record = await returnRepository.findById(id);

  if (!record) {
    throw new AppError("Return not found", 404, "RETURN_NOT_FOUND");
  }

  assertTransition(record.status, "cancelled", "customer");

  const updated = await returnRepository.claimStatus(id, ["requested"], {
    $set: {
      status: "cancelled",
      ...transitionFields("cancelled", userId),
    },
  });

  if (!updated) {
    throw new AppError(
      "Return can no longer be cancelled",
      409,
      "RETURN_STATE_INVALID",
    );
  }

  return customerDetail(updated);
};

export const uploadReturnPhoto = async (
  userId: string,
  file: Express.Multer.File | undefined,
) => {
  if (!file) {
    throw new AppError("Photo file is required", 400, "VALIDATION_ERROR");
  }

  return await uploadToR2(`returns/${userId}`, file.buffer);
};

export const getReturns = async (
  limit: number,
  page: number,
  query: Query = {},
) => {
  const filter: QueryFilter<IReturnRequest> = {};

  if (query.status) filter.status = query.status;
  if (query.orderId) filter.order = query.orderId;

  if (query.from || query.to) {
    filter.requestedAt = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    };
  }

  const search = query.search?.trim();

  if (search) {
    if (Types.ObjectId.isValid(search)) {
      filter.$or = [{ _id: search }, { order: search }];
    } else {
      const orderIds = await orderRepository.findIdsByBuyerSearch(search);

      filter.$or = [{ order: { $in: orderIds } }];
    }
  }

  const [records, total] = await Promise.all([
    returnRepository.find((page - 1) * limit, limit, filter),
    returnRepository.countDocuments(filter),
  ]);

  return {
    items: records.map(toAdminSummary),
    pagination: paginate(total, page, limit),
  };
};

export const getReturn = async (id: string) => await adminDetail(id);

const receiveReturn = async (
  initial: ReturnRecord,
  adminId: string,
  body: AdminStatusBody,
) => {
  const choices = body.items ?? [];

  assertNoDuplicateRestockChoices(choices);

  const itemIds = new Set(initial.items.map((item) => item.orderLineId));

  if (choices.some((choice) => !itemIds.has(choice.orderLineId))) {
    throw new AppError(
      "Receive item does not belong to this return",
      400,
      "RETURN_LINE_INVALID",
    );
  }

  if (initial.status === "received") {
    if (
      initial.restockStatus === "done" ||
      initial.restockStatus === "skipped"
    ) {
      return initial;
    }
  }

  const now = new Date();
  const claimed =
    initial.status === "approved"
      ? await returnRepository.claimReceive(
          String(initial._id),
          adminId,
          now,
          body.adminNotes,
        )
      : await returnRepository.claimRestockRetry(
          String(initial._id),
          body.adminNotes,
        );

  if (!claimed) {
    const current = await returnRepository.findById(String(initial._id));

    if (!current) {
      throw new AppError("Return not found", 404, "RETURN_NOT_FOUND");
    }

    if (current.status === "received") return current;

    throw new AppError(
      "Return cannot be received from its current state",
      409,
      "RETURN_STATE_INVALID",
    );
  }

  await restockReturn(claimed, choices);

  return claimed;
};

const transitionReturn = async (
  record: ReturnRecord,
  adminId: string,
  body: AdminStatusBody,
) => {
  const target = body.status;
  const updated = await returnRepository.claimStatus(
    String(record._id),
    [record.status],
    {
      $set: {
        status: target,
        ...transitionFields(target, adminId),
        ...(body.adminNotes ? { adminNotes: body.adminNotes } : {}),
        ...(target === "rejected"
          ? { rejectionReason: body.rejectionReason }
          : {}),
      },
    },
  );

  if (!updated) {
    const current = await returnRepository.findById(String(record._id));

    if (current?.status === target) return current;

    throw new AppError(
      "Return cannot move to that state",
      409,
      "RETURN_STATE_INVALID",
    );
  }

  const order = await orderRepository.findByIdForReturn(String(updated.order));

  if (order && target === "approved") {
    await sendReturnApprovedEmail(order, returnEmailRecord(updated));
  }

  if (order && target === "rejected") {
    await sendReturnRejectedEmail(order, returnEmailRecord(updated));
  }

  return updated;
};

export const updateReturnStatus = async (
  id: string,
  adminId: string,
  body: AdminStatusBody,
) => {
  const record = await returnRepository.findById(id);

  if (!record) {
    throw new AppError("Return not found", 404, "RETURN_NOT_FOUND");
  }

  const result = canTransition(record.status, body.status, "admin");

  if (result === "invalid") {
    throw new AppError(
      `Return cannot move from ${record.status} to ${body.status}`,
      409,
      "RETURN_STATE_INVALID",
    );
  }

  if (result === "noop") {
    if (body.status === "received") {
      await receiveReturn(record, adminId, body);
    }

    return adminDetail(id);
  }

  if (body.status === "received") {
    await receiveReturn(record, adminId, body);
  } else {
    await transitionReturn(record, adminId, body);
  }

  return adminDetail(id);
};

export const refundReturn = async (
  id: string,
  adminId: string,
  body: RefundBody,
) => {
  await refundReturnRecord(id, adminId, body);

  return adminDetail(id);
};
