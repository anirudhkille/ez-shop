import type { AttentionReason } from "@/modules/admin-ops/admin-operations.rules";

export interface AttentionOrderItem {
  _id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  totalAmount: number;
  paymentStatus: string;
  paymentType: string | null;
  orderStatus: string;
  createdAt: string | null;
  deliveredAt: string | null;
  stockConflict: boolean;
  flags: {
    stockConflict: boolean;
    failedPayment: boolean;
    stalePendingCard: boolean;
  };
  attentionReasons: AttentionReason[];
}

export type BulkOrderOutcome = "updated" | "skipped" | "failed";
export type BulkOrderOutcomeCounts = Record<BulkOrderOutcome, number>;

export interface BulkOrderResultItem {
  orderId: string;
  outcome: BulkOrderOutcome;
  previousStatus?: string;
  orderStatus?: string;
  deliveredAt?: string;
  code?: string;
  reason?: string;
}

export interface BulkOrderStatusResult extends BulkOrderOutcomeCounts {
  results: BulkOrderResultItem[];
}
