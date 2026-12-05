import {
  actorLabel,
  formatCurrency,
  formatDateTime,
  REFUND_STATUS_LABELS,
} from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

interface TimelineEntry {
  key: string;
  label: string;
  at: string;
  actor?: string;
  detail?: string;
  tone?: "success" | "destructive" | "info";
}

function lifecycleEntries(request: IReturnRequest): TimelineEntry[] {
  const entries: TimelineEntry[] = [
    {
      key: "requested",
      label: "Return requested",
      at: request.requestedAt,
      detail: `${request.items.length} item${request.items.length === 1 ? "" : "s"}`,
    },
  ];

  if (request.approvedAt) {
    entries.push({
      key: "approved",
      label: "Return approved",
      at: request.approvedAt,
      actor: actorLabel(request.approvedBy),
      tone: "info",
    });
  }

  if (request.rejectedAt) {
    entries.push({
      key: "rejected",
      label: "Return rejected",
      at: request.rejectedAt,
      actor: actorLabel(request.rejectedBy),
      detail: request.rejectionReason,
      tone: "destructive",
    });
  }

  if (request.receivedAt) {
    entries.push({
      key: "received",
      label: "Items received",
      at: request.receivedAt,
      actor: actorLabel(request.receivedBy),
      detail: request.restockStatus
        ? `Restock: ${request.restockStatus}`
        : undefined,
      tone: "info",
    });
  }

  if (request.refundedAt) {
    entries.push({
      key: "refunded",
      label: "Refund completed",
      at: request.refundedAt,
      detail: request.refund
        ? `${formatCurrency(request.refund.amount)} via ${request.refund.provider}`
        : formatCurrency(request.refundTotal),
      tone: "success",
    });
  }

  if (request.cancelledAt) {
    entries.push({
      key: "cancelled",
      label: "Return cancelled",
      at: request.cancelledAt,
      actor: actorLabel(request.cancelledBy),
      detail: "No stock change.",
    });
  }

  return entries.sort(
    (left, right) => new Date(left.at).getTime() - new Date(right.at).getTime()
  );
}

const DOT_CLASS: Record<string, string> = {
  success: "bg-success",
  destructive: "bg-destructive",
  info: "bg-info",
  default: "bg-border",
};

export function ReturnTimeline({ request }: { request: IReturnRequest }) {
  const entries = lifecycleEntries(request);
  const ledger = request.refundEvents ?? [];

  return (
    <div className="space-y-6">
      <ol className="space-y-4">
        {entries.map((entry) => (
          <li key={entry.key} className="flex gap-3">
            <span
              className={`mt-1.5 size-2.5 shrink-0 rounded-full ${
                DOT_CLASS[entry.tone ?? "default"]
              }`}
              aria-hidden
            />
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{entry.label}</p>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(entry.at)}
              </p>
              {entry.detail ? (
                <p className="text-sm text-muted-foreground">{entry.detail}</p>
              ) : null}
              {entry.actor && entry.actor !== "—" ? (
                <p className="text-xs text-muted-foreground">
                  By {entry.actor}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {ledger.length > 0 ? (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold tracking-wide uppercase">
            Refund ledger
          </h3>
          <div className="space-y-2">
            {ledger.map((event, index) => (
              <div
                key={event._id ?? `${event.at}-${event.type}-${index}`}
                className="rounded-none border border-border p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{event.type}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(event.at)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="uppercase">{event.provider}</span>
                  <span>{event.source}</span>
                  {typeof event.amount === "number" ? (
                    <span>{formatCurrency(event.amount)}</span>
                  ) : null}
                  {event.status ? (
                    <span>{REFUND_STATUS_LABELS[event.status]}</span>
                  ) : null}
                  {event.reference ? (
                    <span className="font-mono">{event.reference}</span>
                  ) : null}
                  {event.actor ? (
                    <span>By {actorLabel(event.actor)}</span>
                  ) : null}
                </div>
                {event.note ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {event.note}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
