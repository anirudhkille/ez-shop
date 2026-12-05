import { z } from "zod";

import {
  idParamSchema,
  objectIdSchema,
  paginationQuerySchema,
  searchQuerySchema,
} from "@/validation/common.schema";
import {
  REFUND_METHODS,
  RETURN_CONDITIONS,
  RETURN_REASONS,
  RETURN_STATUSES,
} from "@/modules/return/return.model";
import { AppError } from "@/utils/app-error";

const RETURN_PHOTO_LIMIT = 3;
const MAX_RETURN_ITEMS = 20;

const returnConditionSchema = z.enum(RETURN_CONDITIONS, {
  message: "Invalid return condition",
});

const returnReasonSchema = z.enum(RETURN_REASONS, {
  message: "Invalid return reason",
});

const returnStatusSchema = z.enum(RETURN_STATUSES, {
  message: "Invalid return status",
});

const returnPhotoSchema = z
  .string()
  .trim()
  .url("Photo must be a URL")
  .max(2048, "Photo URL is too long");

const returnItemInputSchema = z.object({
  orderLineId: objectIdSchema,
  quantity: z
    .number()
    .int("Quantity must be an integer")
    .min(1, "Quantity must be at least 1"),
  condition: returnConditionSchema,
  reason: returnReasonSchema,
  photos: z.array(returnPhotoSchema).max(RETURN_PHOTO_LIMIT).optional(),
});

export const createReturnSchema = z.object({
  orderId: objectIdSchema,
  idempotencyKey: z.string().trim().max(120).optional(),
  items: z.array(returnItemInputSchema).max(MAX_RETURN_ITEMS),
});

export const returnStatusUpdateSchema = z
  .object({
    status: z.enum(["approved", "rejected", "received", "cancelled"], {
      message: "Invalid status update",
    }),
    adminNotes: z.string().trim().max(2000).optional(),
    rejectionReason: z.string().trim().max(500).optional(),
    items: z
      .array(
        z.object({
          orderLineId: objectIdSchema,
          restock: z.boolean(),
        }),
      )
      .max(MAX_RETURN_ITEMS)
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.status === "rejected" && !value.rejectionReason) {
      context.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "A rejection reason is required",
      });
    }

    if (value.status !== "rejected" && value.rejectionReason) {
      context.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "A rejection reason is only valid when rejecting",
      });
    }
  });

const refundMethodSchema = z.enum(REFUND_METHODS, {
  message: "Invalid refund method",
});

export const refundReturnSchema = z
  .object({
    provider: z.enum(["stripe", "manual"], {
      message: "Invalid refund provider",
    }),
    method: refundMethodSchema.optional(),
    reference: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(2000).optional(),
    shippingReimbursement: z.number().finite().min(0).optional(),
  })
  .superRefine((value, context) => {
    if (value.provider === "manual" && !value.method) {
      context.addIssue({
        code: "custom",
        path: ["method"],
        message: "A refund method is required for manual refunds",
      });
    }

    if (value.provider === "manual" && value.method === "card") {
      context.addIssue({
        code: "custom",
        path: ["method"],
        message: "Card refunds must use the Stripe provider",
      });
    }

    if (
      value.provider === "manual" &&
      (value.method === "bank_transfer" || value.method === "upi") &&
      !value.reference
    ) {
      context.addIssue({
        code: "custom",
        path: ["reference"],
        message: "A reference is required for this refund method",
      });
    }
  });

const optionalDateQuery = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.coerce.date().optional(),
);

export const returnMyListQuerySchema = paginationQuerySchema.extend({
  status: returnStatusSchema.optional(),
  orderId: objectIdSchema.optional(),
});

export const returnAdminListQuerySchema = paginationQuerySchema.extend({
  status: returnStatusSchema.optional(),
  search: searchQuerySchema,
  orderId: objectIdSchema.optional(),
  from: optionalDateQuery,
  to: optionalDateQuery,
});

export const returnIdParamSchema = idParamSchema;

const returnPhotoPrefix = (publicUrl: string): string =>
  `${publicUrl.replace(/\/+$/, "")}/`;

export const isReturnPhotoUrl = (url: string, publicUrl: string): boolean =>
  url.trim().startsWith(returnPhotoPrefix(publicUrl));

export const assertPhotoLimit = (items: { photos?: string[] }[]): void => {
  const count = items.reduce(
    (total, item) => total + (item.photos?.length ?? 0),
    0,
  );

  if (count > RETURN_PHOTO_LIMIT) {
    throw new AppError(
      `A return may include at most ${RETURN_PHOTO_LIMIT} photos`,
      400,
      "RETURN_PHOTO_LIMIT",
    );
  }
};

export const assertPhotoUrls = (
  items: { photos?: string[] }[],
  publicUrl: string,
): void => {
  const invalid = items.some((item) =>
    (item.photos ?? []).some((photo) => !isReturnPhotoUrl(photo, publicUrl)),
  );

  if (invalid) {
    throw new AppError(
      "Return photos must be uploaded to EZ Shop storage",
      400,
      "RETURN_PHOTO_INVALID",
    );
  }
};

export const assertReturnItemsPresent = (
  items: { orderLineId: string }[],
): void => {
  if (items.length === 0) {
    throw new AppError(
      "At least one item is required",
      400,
      "RETURN_ITEMS_EMPTY",
    );
  }
};

export const assertUniqueOrderLines = (
  items: { orderLineId: string }[],
): void => {
  const seen = new Set<string>();

  for (const item of items) {
    if (seen.has(item.orderLineId)) {
      throw new AppError(
        "An order line can only appear once in a return",
        400,
        "RETURN_DUPLICATE_LINE",
      );
    }

    seen.add(item.orderLineId);
  }
};

export const assertNoDuplicateRestockChoices = (
  items: { orderLineId: string }[],
): void => {
  const seen = new Set<string>();

  for (const item of items) {
    if (seen.has(item.orderLineId)) {
      throw new AppError(
        "An order line can only appear once in a receive request",
        400,
        "RETURN_DUPLICATE_LINE",
      );
    }

    seen.add(item.orderLineId);
  }
};
