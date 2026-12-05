import { Link } from "react-router";

import { AlertTriangle } from "lucide-react";

import { Image } from "@/shared/components/ui/img";
import { formatPrice } from "@/shared/lib/format-price";

import { RefundStatusPill } from "../components/return-status-pill";
import { ReturnSummaryRow } from "../components/return-summary-row";
import { formatReturnDateTime } from "../lib/return-format";
import {
  REFUND_METHOD_LABELS,
  RETURN_CONDITION_LABELS,
  RETURN_REASON_LABELS,
  type TReturnDetail,
  type TReturnItem,
} from "../types";

function ReturnItemCard({ item }: { item: TReturnItem }) {
  const meta = [item.size ? `Size ${item.size}` : null, item.color, item.sku]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="border-brand-border/40 border-t py-4 first:border-t-0">
      <div className="flex gap-3">
        <div className="bg-brand-surface-raised flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg">
          {item.productImage ? (
            <Image
              src={item.productImage}
              alt={item.productName}
              className="object-contain"
            />
          ) : (
            <span className="font-display text-muted-foreground text-[9px]">
              No image
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-body text-foreground truncate text-sm font-semibold">
            {item.productName}
          </p>
          {meta ? (
            <p className="font-body text-muted-foreground mt-0.5 text-xs">
              {meta}
            </p>
          ) : null}
          <p className="font-body text-muted-foreground mt-0.5 text-xs">
            Qty {item.quantity} of {item.orderedQuantity}
          </p>
        </div>

        <p className="font-body text-success shrink-0 text-sm font-semibold">
          {formatPrice(item.refundAmount)}
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Unit price</dt>
          <dd className="font-body text-foreground mt-0.5">
            {formatPrice(item.unitPrice)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Gross</dt>
          <dd className="font-body text-foreground mt-0.5">
            {formatPrice(item.grossAmount)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Discount</dt>
          <dd className="font-body text-success mt-0.5">
            {item.allocatedDiscount > 0
              ? `-${formatPrice(item.allocatedDiscount)}`
              : formatPrice(0)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Refund</dt>
          <dd className="font-body text-foreground mt-0.5 font-semibold">
            {formatPrice(item.refundAmount)}
          </dd>
        </div>
      </dl>

      <p className="font-body text-muted-foreground mt-2 text-xs">
        Condition:{" "}
        <span className="text-foreground">
          {RETURN_CONDITION_LABELS[item.condition] ?? item.condition}
        </span>{" "}
        · Reason:{" "}
        <span className="text-foreground">
          {RETURN_REASON_LABELS[item.reason] ?? item.reason}
        </span>
      </p>

      {item.photos?.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {item.photos.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="border-brand-border bg-brand-surface-raised block size-14 overflow-hidden rounded-lg border"
            >
              <Image
                src={url}
                alt={`${item.productName} return photo`}
                className="object-cover"
              />
            </a>
          ))}
        </div>
      ) : null}
    </li>
  );
}

export function ReturnItemsSection({ detail }: { detail: TReturnDetail }) {
  const totalQuantity = detail.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <section className="bg-card border-brand-border rounded-2xl border">
      <div className="border-brand-border/40 flex items-center justify-between border-b px-5 py-4">
        <h2 className="font-display text-foreground text-base font-bold uppercase">
          Items
        </h2>
        <span className="font-body text-muted-foreground text-xs">
          {totalQuantity} item{totalQuantity === 1 ? "" : "s"}
        </span>
      </div>

      {detail.items.length === 0 ? (
        <p className="font-body text-muted-foreground px-5 py-4 text-sm">
          No items are recorded on this return.
        </p>
      ) : (
        <ul className="px-5">
          {detail.items.map((item) => (
            <ReturnItemCard key={item.orderLineId} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function ReturnOrderSection({ detail }: { detail: TReturnDetail }) {
  const orderSummary =
    detail.orderSummary ??
    (typeof detail.order === "string" ? null : detail.order);
  const orderId =
    detail.orderSummary?._id ??
    (typeof detail.order === "string" ? detail.order : detail.order._id);

  return (
    <section className="bg-card border-brand-border rounded-2xl border p-5">
      <h2 className="font-display text-foreground mb-4 text-base font-bold uppercase">
        Order
      </h2>
      <p className="font-body text-muted-foreground text-sm">
        Order #{orderId}
      </p>
      <Link
        to={`/account/orders/${orderId}`}
        className="font-body text-brand-orange hover:text-brand-orange/80 mt-2 inline-block text-sm font-semibold"
      >
        View order
      </Link>
      {orderSummary ? (
        <div className="mt-4 space-y-2">
          {orderSummary.orderStatus ? (
            <p className="font-body text-muted-foreground text-sm">
              Status:{" "}
              <span className="text-foreground capitalize">
                {orderSummary.orderStatus}
              </span>
            </p>
          ) : null}
          {typeof orderSummary.totalAmount === "number" ? (
            <p className="font-body text-muted-foreground text-sm">
              Order total:{" "}
              <span className="text-foreground">
                {formatPrice(orderSummary.totalAmount)}
              </span>
            </p>
          ) : null}
          {typeof orderSummary.deliveryCharge === "number" ? (
            <p className="font-body text-muted-foreground text-sm">
              Delivery:{" "}
              <span className="text-foreground">
                {formatPrice(orderSummary.deliveryCharge)}
              </span>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function ReturnRejectionSection({ reason }: { reason?: string }) {
  if (!reason) return null;

  return (
    <section className="border-destructive/30 bg-destructive/5 rounded-2xl border p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle
          size={18}
          className="text-destructive mt-0.5 shrink-0"
          aria-hidden
        />
        <div>
          <h2 className="font-display text-foreground text-base font-bold uppercase">
            Why this return was rejected
          </h2>
          <p className="font-body text-muted-foreground mt-2 text-sm">
            {reason}
          </p>
        </div>
      </div>
    </section>
  );
}

export function ReturnRefundSection({ detail }: { detail: TReturnDetail }) {
  const itemsRefund = detail.items.reduce(
    (sum, item) => sum + item.refundAmount,
    0
  );

  return (
    <section className="bg-card border-brand-border rounded-2xl border p-5">
      <h2 className="font-display text-foreground mb-4 text-base font-bold uppercase">
        Refund summary
      </h2>

      <div className="space-y-3">
        <ReturnSummaryRow label="Items" value={formatPrice(itemsRefund)} />
        <ReturnSummaryRow
          label="Shipping reimbursement"
          value={
            detail.shippingReimbursement > 0
              ? formatPrice(detail.shippingReimbursement)
              : "Not included"
          }
          tone={detail.shippingReimbursement > 0 ? "credit" : undefined}
        />
        <div className="border-brand-border flex items-center justify-between border-t pt-3">
          <span className="font-display text-foreground text-lg font-bold uppercase">
            Total
          </span>
          <span className="font-display text-brand-orange text-2xl font-bold">
            {formatPrice(detail.refundTotal)}
          </span>
        </div>
      </div>

      {detail.refund ? (
        <div className="bg-brand-surface-raised mt-4 space-y-3 rounded-xl p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-body text-muted-foreground text-sm">
              Refund status
            </span>
            <RefundStatusPill status={detail.refund.status} />
          </div>
          <ReturnSummaryRow
            label="Method"
            value={
              REFUND_METHOD_LABELS[detail.refund.method] ?? detail.refund.method
            }
          />
          {detail.refund.reference ? (
            <ReturnSummaryRow
              label="Reference"
              value={detail.refund.reference}
            />
          ) : null}
          {detail.refund.processedAt ? (
            <ReturnSummaryRow
              label="Processed"
              value={formatReturnDateTime(detail.refund.processedAt)}
            />
          ) : null}

          {detail.refund.status === "succeeded" &&
          detail.refund.provider === "stripe" ? (
            <p className="font-body text-muted-foreground text-xs">
              Card refunds usually appear within 5–10 business days after
              approval.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="font-body text-muted-foreground mt-4 text-xs">
          The refund is issued after we receive and inspect the returned items.
        </p>
      )}
    </section>
  );
}
