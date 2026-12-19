import type { ReactNode } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";

import { formatDateTime, shortId } from "@/features/operations/format";
import {
  OrderStatusPill,
  PaymentStatusPill,
} from "@/features/operations/status-pill";
import type {
  OperationsOverview,
  OrderStatus,
  PaymentStatus,
  RecentAuditEvent,
} from "@/features/operations/types";

const ORDER_STATUSES: OrderStatus[] = [
  "processing",
  "shipped",
  "delivered",
];

const PAYMENT_STATUSES: PaymentStatus[] = ["pending", "paid", "failed"];

function PipelineRow({
  label,
  value,
}: {
  label: ReactNode;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt>{label}</dt>
      <dd className="font-display text-lg font-semibold text-foreground tabular-nums">
        {value.toLocaleString("en-IN")}
      </dd>
    </div>
  );
}

export function PipelinePanel({ overview }: { overview: OperationsOverview }) {
  const { orders } = overview;

  return (
    <section className="rounded-none border border-border bg-card p-5">
      <h2 className="font-display text-lg font-semibold text-foreground">
        Order pipeline
      </h2>
      <p className="mt-1 font-body text-xs text-muted-foreground">
        All orders by fulfillment and payment status.
      </p>

      <div className="mt-4 space-y-5">
        <div>
          <h3 className="font-body text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Fulfillment
          </h3>
          <dl className="mt-2 divide-y divide-border border-y border-border">
            {ORDER_STATUSES.map((status) => (
              <PipelineRow
                key={status}
                label={<OrderStatusPill status={status} />}
                value={orders.byOrderStatus[status]}
              />
            ))}
          </dl>
        </div>

        <div>
          <h3 className="font-body text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Payments
          </h3>
          <dl className="mt-2 divide-y divide-border border-y border-border">
            {PAYMENT_STATUSES.map((status) => (
              <PipelineRow
                key={status}
                label={<PaymentStatusPill status={status} />}
                value={orders.byPaymentStatus[status]}
              />
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function auditActor(event: RecentAuditEvent) {
  return event.actor?.email || event.actor?.name || "System";
}

export function RecentAuditPanel({
  audit,
}: {
  audit: OperationsOverview["audit"];
}) {
  return (
    <section className="rounded-none border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-foreground">
            Recent audit activity
          </h2>
          <p className="mt-1 font-body text-xs text-muted-foreground">
            {audit.recentCount.toLocaleString("en-IN")} events in the last{" "}
            {audit.windowHours} hours.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/dashboard/audit">View audit trail</Link>
        </Button>
      </div>

      {audit.recentEvents.length === 0 ? (
        <p className="mt-4 border-t border-border pt-4 font-body text-sm text-muted-foreground">
          No audit events recorded in this window.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {audit.recentEvents.map((event) => (
            <li key={event._id} className="py-3 first:pt-3 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <code className="font-mono text-xs break-words text-foreground">
                  {event.action}
                </code>
                <time
                  dateTime={event.createdAt}
                  className="font-body text-xs whitespace-nowrap text-muted-foreground"
                >
                  {formatDateTime(event.createdAt)}
                </time>
              </div>
              <p className="mt-1 font-body text-sm break-words text-foreground">
                {event.summary}
              </p>
              <p className="mt-1 font-body text-xs text-muted-foreground">
                {auditActor(event)}
                {event.entityId ? ` · #${shortId(event.entityId)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
