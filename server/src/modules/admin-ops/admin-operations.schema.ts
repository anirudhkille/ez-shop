import { z } from "zod";

import { parseAuditDateBoundary } from "@/modules/audit/audit.query";
import {
  ORDER_STATUSES,
  type OrderStatus,
} from "@/modules/admin-ops/admin-operations.rules";
import {
  objectIdSchema,
  paginationQuerySchema,
} from "@/validation/common.schema";

const optionalTrimmed = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string"
        ? value.trim() === ""
          ? undefined
          : value.trim()
        : value,
    z.string().max(maxLength).optional(),
  );

const optionalDateQuery = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid date",
    })
    .optional(),
);

export const attentionOrdersQuerySchema = paginationQuerySchema;

export const bulkOrderStatusSchema = z.object({
  orderIds: z
    .array(objectIdSchema.transform((value) => value.toLowerCase()))
    .min(1, "At least one order is required")
    .max(100, "At most 100 orders can be updated at once")
    .superRefine((ids, context) => {
      const seen = new Set<string>();
      ids.forEach((id, index) => {
        if (seen.has(id)) {
          context.addIssue({
            code: "custom",
            path: [index],
            message: "Order IDs must be unique",
          });
        }
        seen.add(id);
      });
    }),
  orderStatus: z.enum(ORDER_STATUSES, {
    message: "Invalid order status",
  }),
});

export type BulkOrderStatusBody = {
  orderIds: string[];
  orderStatus: OrderStatus;
};

export const auditLogQuerySchema = paginationQuerySchema
  .extend({
    action: optionalTrimmed(120),
    entityType: optionalTrimmed(80),
    entityId: optionalTrimmed(120),
    actor: optionalTrimmed(200),
    from: optionalDateQuery,
    to: optionalDateQuery,
  })
  .superRefine((value, context) => {
    if (!value.from || !value.to) return;

    const from = parseAuditDateBoundary(value.from, "start");
    const to = parseAuditDateBoundary(value.to, "end");
    if (from && to && from.getTime() > to.getTime()) {
      context.addIssue({
        code: "custom",
        path: ["from"],
        message: "`from` must be before or equal to `to`",
      });
    }
  });

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
