import { z } from "zod";

import type { ReturnStatusPayload } from "@/features/returns/api";
import type { ReturnStatusAction } from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

export const statusSchema = z.object({
  adminNotes: z
    .string()
    .max(2000, { message: "Admin notes must be 2000 characters or fewer" })
    .optional(),
  rejectionReason: z
    .string()
    .max(500, { message: "Rejection reason must be 500 characters or fewer" })
    .optional(),
});

export type StatusFormValues = z.infer<typeof statusSchema>;

interface BuildPayloadArgs {
  action: ReturnStatusAction;
  status: ReturnStatusPayload["status"];
  values: StatusFormValues;
  items: IReturnRequest["items"];
  restock: Record<string, boolean>;
}

export function buildStatusPayload({
  action,
  status,
  values,
  items,
  restock,
}: BuildPayloadArgs): ReturnStatusPayload {
  const payload: ReturnStatusPayload = { status };

  if (values.adminNotes?.trim()) {
    payload.adminNotes = values.adminNotes.trim();
  }

  if (action === "reject") {
    payload.rejectionReason = values.rejectionReason?.trim();
  }

  if (action === "receive") {
    payload.items = items.map((item) => ({
      orderLineId: item.orderLineId,
      restock: restock[item.orderLineId] ?? true,
    }));
  }

  return payload;
}
