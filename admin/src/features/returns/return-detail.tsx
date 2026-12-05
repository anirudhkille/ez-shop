"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { ReturnDetailActions } from "@/features/returns/return-detail-actions";
import {
  ReturnAddressCard,
  ReturnCustomerCard,
  ReturnNotesCard,
  ReturnOrderSummaryCard,
  ReturnRefundSummaryCard,
} from "@/features/returns/return-detail-cards";
import { ReturnItemsCard } from "@/features/returns/return-items-card";
import { ReturnRefundDialog } from "@/features/returns/return-refund-dialog";
import { ReturnStatusDialog } from "@/features/returns/return-status-dialog";
import { ReturnStatusPill } from "@/features/returns/return-status-pill";
import { ReturnTimeline } from "@/features/returns/return-timeline";
import {
  formatDateTime,
  getOrder,
  getOrderId,
  type ReturnStatusAction,
  shortId,
} from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

interface ReturnDetailProps {
  request: IReturnRequest;
}

export default function ReturnDetail({ request }: ReturnDetailProps) {
  const router = useRouter();
  const [statusAction, setStatusAction] = useState<ReturnStatusAction | null>(
    null
  );
  const [refundOpen, setRefundOpen] = useState(false);

  const order = getOrder(request.order);
  const orderId = getOrderId(request.order);

  const refresh = () => router.refresh();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-3xl font-bold tracking-tight uppercase">
              Return #{shortId(request._id)}
            </h2>
            <ReturnStatusPill status={request.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Requested {formatDateTime(request.requestedAt)}
          </p>
          {orderId ? (
            <Link
              href={`/dashboard/orders/${orderId}`}
              className="text-sm underline-offset-4 hover:underline"
            >
              Order #{shortId(orderId)}
            </Link>
          ) : null}
        </div>

        <ReturnDetailActions
          request={request}
          onAction={setStatusAction}
          onRefund={() => setRefundOpen(true)}
        />
      </div>

      {request.restockStatus === "failed" ? (
        <p
          className="rounded-none border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          Restock failed. Retry the receive action and check the product stock,
          or correct it manually.
        </p>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <ReturnCustomerCard request={request} />
        <ReturnAddressCard order={order} />
      </div>

      <ReturnOrderSummaryCard order={order} items={request.items} />

      <ReturnItemsCard request={request} />

      <div className="grid gap-6 lg:grid-cols-2">
        <ReturnRefundSummaryCard request={request} />
        <ReturnNotesCard request={request} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Timeline and refund ledger</CardTitle>
        </CardHeader>
        <CardContent>
          <ReturnTimeline request={request} />
        </CardContent>
      </Card>

      <ReturnStatusDialog
        request={request}
        action={statusAction}
        onOpenChange={(open) => {
          if (!open) setStatusAction(null);
        }}
        onSuccess={refresh}
      />

      <ReturnRefundDialog
        request={request}
        open={refundOpen}
        onOpenChange={setRefundOpen}
        onSuccess={refresh}
      />
    </div>
  );
}
