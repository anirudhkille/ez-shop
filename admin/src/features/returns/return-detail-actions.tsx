"use client";

import { Button } from "@/components/ui/button";

import {
  getRefundDisabledReason,
  type ReturnStatusAction,
} from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

interface ReturnDetailActionsProps {
  request: IReturnRequest;
  onAction: (action: ReturnStatusAction) => void;
  onRefund: () => void;
}

export function ReturnDetailActions({
  request,
  onAction,
  onRefund,
}: ReturnDetailActionsProps) {
  const refundDisabledReason = getRefundDisabledReason(request);
  const canRetryRestock =
    request.status === "received" &&
    (request.restockStatus === "pending" || request.restockStatus === "failed");

  if (request.status === "requested") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => onAction("approve")}>
          Approve
        </Button>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => onAction("reject")}
        >
          Reject
        </Button>
        <Button size="sm" variant="outline" onClick={() => onAction("cancel")}>
          Cancel
        </Button>
      </div>
    );
  }

  if (request.status === "approved") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => onAction("receive")}>
          Receive
        </Button>
        <Button size="sm" variant="outline" onClick={() => onAction("cancel")}>
          Cancel
        </Button>
      </div>
    );
  }

  if (request.status === "received") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {canRetryRestock ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onAction("receive")}
          >
            Retry restock
          </Button>
        ) : null}
        <Button
          size="sm"
          onClick={onRefund}
          disabled={Boolean(refundDisabledReason)}
          title={refundDisabledReason ?? "Refund return"}
        >
          {request.refund?.status === "failed" ? "Retry refund" : "Refund"}
        </Button>
        {refundDisabledReason ? (
          <p className="basis-full text-xs text-muted-foreground">
            {refundDisabledReason}
          </p>
        ) : null}
      </div>
    );
  }

  return null;
}
