import { Check, X } from "lucide-react";

import { formatReturnDateTime } from "../lib/return-format";
import type { TReturnDetail } from "../types";

type TStepState = "done" | "current" | "upcoming" | "stopped";

type TStep = {
  label: string;
  date?: string;
  state: TStepState;
};

const STATUS_STAGE_INDEX: Record<string, number> = {
  requested: 0,
  approved: 1,
  received: 2,
  refunded: 3,
};

const buildSteps = (detail: TReturnDetail): TStep[] => {
  if (detail.status === "rejected") {
    return [
      {
        label: "Requested",
        date: detail.requestedAt,
        state: "done",
      },
      {
        label: "Rejected",
        date: detail.rejectedAt,
        state: "stopped",
      },
    ];
  }

  if (detail.status === "cancelled") {
    return [
      {
        label: "Requested",
        date: detail.requestedAt,
        state: "done",
      },
      {
        label: "Cancelled",
        date: detail.cancelledAt,
        state: "stopped",
      },
    ];
  }

  const stages = [
    { label: "Requested", date: detail.requestedAt },
    { label: "Approved", date: detail.approvedAt },
    { label: "Received", date: detail.receivedAt },
    { label: "Refunded", date: detail.refundedAt },
  ];
  const currentIndex = STATUS_STAGE_INDEX[detail.status] ?? 0;

  return stages.map((stage, index) => {
    const state: TStepState =
      index < currentIndex
        ? "done"
        : index === currentIndex
          ? detail.status === "refunded"
            ? "done"
            : "current"
          : "upcoming";

    return { ...stage, state };
  });
};

const DOT_CLASSES: Record<TStepState, string> = {
  done: "bg-success text-primary-foreground",
  current: "bg-brand-orange text-primary-foreground",
  upcoming: "border-brand-border bg-card text-muted-foreground border",
  stopped: "bg-destructive text-destructive-foreground",
};

export function ReturnTimeline({ detail }: { detail: TReturnDetail }) {
  const steps = buildSteps(detail);

  return (
    <ol aria-label="Return status timeline" className="space-y-0">
      {steps.map((step, index) => (
        <li key={step.label} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span
              className={`font-body flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${DOT_CLASSES[step.state]}`}
              aria-hidden
            >
              {step.state === "done" ? (
                <Check size={13} />
              ) : step.state === "stopped" ? (
                <X size={13} />
              ) : (
                <span className="size-1.5 rounded-full bg-current" />
              )}
            </span>
            {index < steps.length - 1 ? (
              <span
                className="bg-brand-border min-h-6 w-px flex-1"
                aria-hidden
              />
            ) : null}
          </div>

          <div className="pb-4">
            <p
              className={`font-body text-sm font-semibold ${
                step.state === "upcoming"
                  ? "text-muted-foreground"
                  : "text-foreground"
              }`}
            >
              {step.label}
            </p>
            <p className="font-body text-muted-foreground mt-0.5 text-xs">
              {step.date
                ? formatReturnDateTime(step.date)
                : step.state === "upcoming"
                  ? "Pending"
                  : "—"}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
