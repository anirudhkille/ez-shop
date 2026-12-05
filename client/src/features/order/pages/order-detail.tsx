import { Link, useParams } from "react-router";

import { ArrowLeft, Package } from "lucide-react";

import { ReturnItemsAction } from "@/features/returns";
import { Container } from "@/shared/components/container";
import { Head } from "@/shared/components/head";

import { OrderLineItems } from "../components/order-line-items";
import { useDownloadInvoice } from "../hooks/use-invoice";
import { useOrderDetail } from "../hooks/use-order";
import {
  AddressSection,
  OrderHeader,
  OrderMetaTiles,
  PaymentSummary,
} from "./order-detail-sections";

export default function OrderDetail() {
  const { orderId = "" } = useParams();
  const { data, isLoading, isError } = useOrderDetail(orderId);
  const { mutate: downloadInvoice, isPending: downloading } =
    useDownloadInvoice();

  const order = data?.data;

  if (isLoading) {
    return (
      <>
        <Head
          title="Loading Order | EZ Shop"
          description="Loading order details from EZ Shop."
          noIndex
        />
        <Container className="mt-10 max-w-4xl px-5 py-16 sm:px-8 md:px-10">
          <div className="bg-muted-foreground/20 h-6 w-32 animate-pulse rounded" />
          <div className="bg-card border-brand-border mt-6 h-40 animate-pulse rounded-2xl border" />
        </Container>
      </>
    );
  }

  if (isError || !order) {
    return (
      <>
        <Head title="Order Not Found | EZ Shop" noIndex />
        <Container className="mt-10 max-w-4xl px-5 py-16 sm:px-8 md:px-10">
          <Link
            to="/account/orders"
            className="font-body text-brand-orange hover:text-brand-orange/80 inline-flex items-center gap-1 text-sm transition-colors"
          >
            <ArrowLeft size={14} /> Back to orders
          </Link>
          <div className="bg-card border-brand-border mt-6 rounded-2xl border p-12 text-center">
            <Package
              size={40}
              className="text-muted-foreground/40 mx-auto mb-4"
              aria-hidden
            />
            <h1 className="font-display text-foreground text-2xl font-bold uppercase">
              Order not found
            </h1>
            <p className="font-body text-muted-foreground mt-2 text-sm">
              We could not load this order. It may belong to another account, or
              the link may be incorrect.
            </p>
          </div>
        </Container>
      </>
    );
  }

  const items = order.products ?? [];
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const fullOrderId = order._id;
  const deliveryCharge = order.deliveryCharge ?? 0;

  return (
    <>
      <Head
        title={`Order #${fullOrderId} | EZ Shop`}
        description={`Details for order #${fullOrderId} at EZ Shop.`}
        noIndex
      />
      <Container className="mt-10 max-w-4xl px-5 py-16 sm:px-8 md:px-10">
        <Link
          to="/account/orders"
          className="font-body text-brand-orange hover:text-brand-orange/80 inline-flex items-center gap-1 text-sm transition-colors"
        >
          <ArrowLeft size={14} /> Back to orders
        </Link>

        <OrderHeader
          order={order}
          orderId={fullOrderId}
          downloading={downloading}
          onDownload={downloadInvoice}
          returnAction={<ReturnItemsAction order={order} />}
        />

        <div className="space-y-6">
          <OrderMetaTiles order={order} />

          <section className="bg-card border-brand-border rounded-2xl border">
            <div className="border-brand-border/40 flex items-center justify-between border-b px-5 py-4">
              <h2 className="font-display text-foreground text-base font-bold uppercase">
                Items
              </h2>
              <span className="font-body text-muted-foreground text-xs">
                {itemCount} item{itemCount === 1 ? "" : "s"}
              </span>
            </div>
            <OrderLineItems items={items} orderStatus={order.orderStatus} />
          </section>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <AddressSection address={order.address} />
            <PaymentSummary order={order} deliveryCharge={deliveryCharge} />
          </div>
        </div>
      </Container>
    </>
  );
}
