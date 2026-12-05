import { z } from "zod";

import {
  CUSTOMER_REFUND_METHODS,
  formatCurrency,
} from "@/features/returns/return-utils";

import type { RefundMethod } from "@/types";

export const refundMethods = CUSTOMER_REFUND_METHODS as [
  RefundMethod,
  ...RefundMethod[],
];

export function buildRefundSchema(maxShipping: number, isManual: boolean) {
  return z
    .object({
      shippingReimbursement: z.string().optional(),
      method: z.enum(refundMethods).optional(),
      reference: z.string().optional(),
      notes: z
        .string()
        .max(2000, { message: "Notes must be 2000 characters or fewer" })
        .optional(),
    })
    .superRefine((values, ctx) => {
      if (values.shippingReimbursement) {
        const amount = Number(values.shippingReimbursement);
        if (!Number.isFinite(amount) || amount < 0 || amount > maxShipping) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["shippingReimbursement"],
            message: `Enter an amount between 0 and ${formatCurrency(maxShipping)}`,
          });
        }
      }

      if (
        isManual &&
        (values.method === "bank_transfer" || values.method === "upi") &&
        !values.reference?.trim()
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reference"],
          message: "A reference is required for this method",
        });
      }
    });
}

export type RefundFormValues = z.infer<ReturnType<typeof buildRefundSchema>>;
