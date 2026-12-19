import type { IPagination } from "@/types";

export type OrderStatus = "processing" | "shipped" | "delivered";
export type PaymentStatus = "pending" | "paid" | "failed";
export type AttentionReason =
  | "stock_conflict"
  | "failed_payment"
  | "stale_pending_card";

export interface RecentAuditEvent {
  _id: string;
  actor?: {
    id?: string;
    email?: string;
    name?: string;
  };
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt: string;
}

export interface OperationsOverview {
  generatedAt: string;
  staleCardCutoffMinutes: number;
  orders: {
    total: number;
    byOrderStatus: Record<OrderStatus, number>;
    byPaymentStatus: Record<PaymentStatus, number>;
    stalePendingCard: number;
    stockConflict: number;
    attention: number;
  };
  returns: {
    active: number;
    failed: number;
  };
  audit: {
    windowHours: number;
    recentCount: number;
    recentEvents: RecentAuditEvent[];
  };
}

export interface OverviewPayload {
  success?: boolean;
  message?: string;
  data?: OperationsOverview;
}

export interface AttentionOrder {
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

export interface AttentionOrdersPayload {
  success?: boolean;
  message?: string;
  data?: AttentionOrder[];
  pagination?: IPagination;
}

export type BulkOrderOutcome = "updated" | "skipped" | "failed";

export interface BulkOrderResultItem {
  orderId: string;
  outcome: BulkOrderOutcome;
  previousStatus?: string;
  orderStatus?: string;
  deliveredAt?: string;
  code?: string;
  reason?: string;
}

export interface BulkOrderStatusData {
  updated: number;
  skipped: number;
  failed: number;
  results: BulkOrderResultItem[];
}

export interface BulkOrderStatusPayload {
  success?: boolean;
  message?: string;
  data?: BulkOrderStatusData;
}
