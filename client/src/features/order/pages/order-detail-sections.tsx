import type { ReactNode } from "react";

import { Link } from "react-router";

import { CreditCard, Download, MapPin, Truck, Wallet } from "lucide-react";

import { formatPrice } from "@/shared/lib/format-price";

import { OrderStatusPill } from "../components/order-line-items";
import type { useOrderDetail } from "../hooks/use-order";
import { isAwaitingPayment } from "../lib/order-status";

type TOrderDetailData = NonNullable<
  ReturnType<typeof useOrderDetail>["data"]
>["data"];

const DELIVERY_LABELS: Record<string, string> = {
  standard: "Standard",
  express: "Express",
  "same-day": "Same day",
};

const PAYMENT_LABELS: Record<string, string> = {
  cod: "Cash on delivery",
  card: "Card",
};

function SummaryRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "credit" | "strong";
}) {
  return (
    <div className="font-body flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={
          tone === "credit"
            ? "text-success"
            : tone === "strong"
              ? "text-foreground font-semibold"
              : "text-foreground"
        }
      >
        {value}
      </span>
    </div>
  );
}

function MetaTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Truck;
  label: string;
  value: string;
}) {
  return (
    <div className="border-brand-border/40 rounded-xl border p-4">
      <div className="text-muted-foreground mb-2 flex items-center gap-2">
        <Icon size={14} aria-hidden />
        <span className="font-body text-[11px] tracking-wider uppercase">
          {label}
        </span>
      </div>
      <p className="font-body text-foreground text-sm font-semibold">{value}</p>
    </div>
  );
}

export function OrderHeader({
  order,
  orderId,
  downloading,
  onDownload,
  returnAction,
}: {
  order: TOrderDetailData;
  orderId: string;
  downloading: boolean;
  onDownload: (id: string) => void;
  returnAction?: ReactNode;
}) {
  return (
    <div className="mt-4 mb-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-display text-foreground text-xl font-black break-all sm:text-2xl">
          Order #{orderId}
        </h1>
        <p className="font-body text-muted-foreground mt-1 text-sm">
          Placed{" "}
          {new Date(order.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <OrderStatusPill
          status={order.orderStatus}
          awaitingPayment={isAwaitingPayment(order)}
        />
        {returnAction}
        <Link
          to={`/track-order?orderId=${order._id}`}
          className="border-brand-border text-muted-foreground hover:border-brand-orange/50 hover:text-brand-orange font-body inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors"
        >
          <Truck size={14} aria-hidden />
          Track order
        </Link>
        <button
          type="button"
          onClick={() => onDownload(order._id)}
          disabled={downloading}
          className="border-brand-border text-muted-foreground hover:border-brand-orange/50 hover:text-brand-orange font-body inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors disabled:opacity-60"
        >
          <Download size={14} aria-hidden />
          {downloading ? "Preparing…" : "Invoice"}
        </button>
      </div>
    </div>
  );
}

export function OrderMetaTiles({ order }: { order: TOrderDetailData }) {
  const delivery =
    DELIVERY_LABELS[order.deliveryMethod ?? ""] ??
    order.deliveryMethod ??
    "Standard";
  const payment =
    PAYMENT_LABELS[order.paymentType ?? ""] ?? order.paymentType ?? "—";

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <MetaTile icon={Truck} label="Delivery" value={delivery} />
      <MetaTile icon={Wallet} label="Payment" value={payment} />
      <MetaTile
        icon={CreditCard}
        label="Payment status"
        value={
          order.paymentStatus
            ? order.paymentStatus.charAt(0).toUpperCase() +
              order.paymentStatus.slice(1)
            : "—"
        }
      />
    </div>
  );
}

export function AddressSection({
  address,
}: {
  address: TOrderDetailData["address"];
}) {
  return (
    <section className="bg-card border-brand-border rounded-2xl border p-5">
      <h2 className="font-display text-foreground mb-4 text-base font-bold uppercase">
        Delivery address
      </h2>
      {address ? (
        <address className="font-body text-muted-foreground text-sm leading-relaxed not-italic">
          <span className="text-foreground block font-semibold">
            {address.name}
          </span>
          {address.addressLine1}
          {address.addressLine2 ? (
            <>
              <br />
              {address.addressLine2}
            </>
          ) : null}
          <br />
          {address.city}, {address.state} {address.zipCode}
          <br />
          {address.country}
          <br />
          <span className="text-foreground">{address.phone}</span>
        </address>
      ) : (
        <p className="font-body text-muted-foreground flex items-center gap-2 text-sm">
          <MapPin size={14} aria-hidden /> No address on this order
        </p>
      )}
    </section>
  );
}

export function PaymentSummary({
  order,
  deliveryCharge,
}: {
  order: TOrderDetailData;
  deliveryCharge: number;
}) {
  return (
    <section className="bg-card border-brand-border rounded-2xl border p-5">
      <h2 className="font-display text-foreground mb-4 text-base font-bold uppercase">
        Payment summary
      </h2>
      <div className="space-y-3">
        <SummaryRow label="Subtotal" value={formatPrice(order.subtotal ?? 0)} />
        {(order.discount ?? 0) > 0 ? (
          <SummaryRow
            label="Discount"
            value={`-${formatPrice(order.discount ?? 0)}`}
            tone="credit"
          />
        ) : null}
        {order.coupon ? (
          <SummaryRow
            label={`Coupon (${order.coupon.code})`}
            value={`-${formatPrice(order.coupon.discount)}`}
            tone="credit"
          />
        ) : null}
        <SummaryRow
          label="Delivery"
          value={deliveryCharge === 0 ? "Free" : formatPrice(deliveryCharge)}
          tone={deliveryCharge === 0 ? "credit" : undefined}
        />
        <div className="border-brand-border flex items-center justify-between border-t pt-3">
          <span className="font-display text-foreground text-lg font-bold uppercase">
            Total
          </span>
          <span className="font-display text-brand-orange text-2xl font-bold">
            {formatPrice(order.totalAmount)}
          </span>
        </div>
      </div>
    </section>
  );
}
