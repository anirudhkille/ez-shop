import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  RefundStatusPill,
  RestockStatusPill,
} from "@/features/returns/return-status-pill";
import {
  actorLabel,
  formatCurrency,
  formatDateTime,
  getReturnCustomer,
  hasPaymentIntent,
  REFUND_METHOD_LABELS,
} from "@/features/returns/return-utils";

import type { IReturnItem, IReturnOrder, IReturnRequest } from "@/types";

function orderLineName(
  line: IReturnOrder["products"][number],
  items: IReturnItem[]
) {
  if (line.product && typeof line.product === "object") {
    const name = (line.product as { name?: string }).name;
    if (name) return name;
  }

  const match = items.find(
    (item) => item.orderLineId === String(line._id ?? "")
  );
  if (match) return match.productName;

  return line._id ? `Line #${String(line._id).slice(-6)}` : "Product";
}

export function ReturnCustomerCard({ request }: { request: IReturnRequest }) {
  const customer = getReturnCustomer(request);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Customer</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="font-medium">{customer.name || "—"}</p>
        <p className="text-muted-foreground">{customer.email || "—"}</p>
        <p>{customer.phone || "—"}</p>
      </CardContent>
    </Card>
  );
}

export function ReturnAddressCard({ order }: { order: IReturnOrder | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Delivery address</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        {order?.address ? (
          <>
            <p className="font-medium">{order.address.name}</p>
            <p>{order.address.addressLine1}</p>
            {order.address.addressLine2 ? (
              <p>{order.address.addressLine2}</p>
            ) : null}
            <p>
              {order.address.city}, {order.address.state}{" "}
              {order.address.zipCode}
            </p>
            <p>{order.address.country}</p>
            <p className="pt-1 text-muted-foreground">
              Phone: {order.address.phone}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">Order details unavailable.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function ReturnOrderSummaryCard({
  order,
  items,
}: {
  order: IReturnOrder | null;
  items: IReturnItem[];
}) {
  if (!order) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Order summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Order details unavailable.
          </p>
        </CardContent>
      </Card>
    );
  }

  const discount = order.discount ?? order.coupon?.discount ?? 0;
  const isCard = order.paymentType === "card";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Order summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 text-sm">
          {order.products.map((line, index) => (
            <div
              key={line._id ?? `${line.product}-${index}`}
              className="flex items-start justify-between gap-3"
            >
              <div>
                <p className="font-medium">{orderLineName(line, items)}</p>
                <p className="text-xs text-muted-foreground">
                  {[line.color, line.size].filter(Boolean).join(" · ")}
                  {line.quantity ? ` · Qty ${line.quantity}` : ""}
                </p>
              </div>
              <span>{formatCurrency(line.price * line.quantity)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Discount</span>
            <span>-{formatCurrency(discount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery</span>
            <span>{formatCurrency(order.deliveryCharge)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>{formatCurrency(order.totalAmount)}</span>
          </div>
          {typeof order.refundedAmount === "number" &&
          order.refundedAmount > 0 ? (
            <div className="flex justify-between text-muted-foreground">
              <span>Refunded so far</span>
              <span>{formatCurrency(order.refundedAmount)}</span>
            </div>
          ) : null}
        </div>

        <div className="space-y-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between">
            <span>Payment type</span>
            <span className="uppercase">{order.paymentType || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span>Payment status</span>
            <span className="capitalize">{order.paymentStatus || "—"}</span>
          </div>
          {isCard ? (
            <div className="flex justify-between">
              <span>Stripe intent</span>
              <span>{hasPaymentIntent(order) ? "Present" : "Missing"}</span>
            </div>
          ) : null}
          {order.deliveredAt ? (
            <div className="flex justify-between">
              <span>Delivered</span>
              <span>{formatDateTime(order.deliveredAt)}</span>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function ReturnRefundSummaryCard({
  request,
}: {
  request: IReturnRequest;
}) {
  const refund = request.refund;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Refund summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span>Computed refund total</span>
          <span className="font-semibold">
            {formatCurrency(request.refundTotal)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Shipping reimbursement</span>
          <span>{formatCurrency(request.shippingReimbursement)}</span>
        </div>

        {refund ? (
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <span>Refund status</span>
              <RefundStatusPill status={refund.status} />
            </div>
            <div className="flex justify-between">
              <span>Amount</span>
              <span>{formatCurrency(refund.amount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Provider</span>
              <span className="uppercase">{refund.provider}</span>
            </div>
            <div className="flex justify-between">
              <span>Method</span>
              <span>{REFUND_METHOD_LABELS[refund.method]}</span>
            </div>
            <div className="flex justify-between">
              <span>Reference</span>
              <span className="font-mono text-xs">
                {refund.reference || "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Processed by</span>
              <span>{actorLabel(refund.processedBy)}</span>
            </div>
            <div className="flex justify-between">
              <span>Processed at</span>
              <span>{formatDateTime(refund.processedAt)}</span>
            </div>
            {refund.notes ? (
              <p className="pt-1 text-muted-foreground">{refund.notes}</p>
            ) : null}
          </div>
        ) : (
          <p className="border-t border-border pt-3 text-muted-foreground">
            No refund has been processed yet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function ReturnNotesCard({ request }: { request: IReturnRequest }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes and restock</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Restock status</span>
          <RestockStatusPill status={request.restockStatus ?? "pending"} />
          {request.restockedAt ? (
            <span className="text-xs text-muted-foreground">
              {formatDateTime(request.restockedAt)}
            </span>
          ) : null}
        </div>

        {request.rejectionReason ? (
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Rejection reason
            </p>
            <p className="mt-1">{request.rejectionReason}</p>
          </div>
        ) : null}

        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Admin notes
          </p>
          <p className="mt-1 whitespace-pre-wrap">
            {request.adminNotes || "No admin notes."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
