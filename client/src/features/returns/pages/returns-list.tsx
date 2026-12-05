import { Link } from "react-router";

import { ChevronRight, RotateCcw } from "lucide-react";

import { PanelHeader } from "@/shared/components/panel-header";
import { useInfiniteScroll } from "@/shared/hooks/use-infinite-scroll";
import { formatPrice } from "@/shared/lib/format-price";

import { ReturnStatusPill } from "../components/return-status-pill";
import { useMyReturnsList } from "../hooks/use-returns";
import { formatReturnDate, getReturnOrderId } from "../lib/return-format";
import type { TReturnSummary } from "../types";

function ReturnCard({ item }: { item: TReturnSummary }) {
  const orderId = getReturnOrderId(item.order);
  const itemCount =
    typeof item.itemCount === "number"
      ? `${item.itemCount} item${item.itemCount === 1 ? "" : "s"}`
      : "Return request";

  return (
    <Link
      to={`/account/returns/${item._id}`}
      className="bg-card border-brand-border hover:border-brand-orange/40 block rounded-2xl border p-5 transition-colors"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-foreground text-sm font-bold break-all">
            Return #{item._id}
          </h3>
          <p className="font-body text-muted-foreground mt-1 text-xs">
            Order #{orderId} · {itemCount}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <ReturnStatusPill status={item.status} />
          <p className="font-display text-brand-orange text-base font-bold whitespace-nowrap">
            {formatPrice(item.refundTotal)}
          </p>
          <ChevronRight
            size={16}
            className="text-muted-foreground"
            aria-hidden
          />
        </div>
      </div>

      <div className="border-brand-border/40 mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="font-body text-muted-foreground text-xs">
          Requested {formatReturnDate(item.requestedAt)}
        </p>
        <p className="font-body text-muted-foreground text-xs">
          Last update {formatReturnDate(item.updatedAt)}
        </p>
      </div>
    </Link>
  );
}

export default function ReturnsList() {
  const { returns, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMyReturnsList();

  const loadMoreRef = useInfiniteScroll(
    fetchNextPage,
    !!hasNextPage && !isFetchingNextPage
  );

  return (
    <>
      <PanelHeader
        title="Returns"
        subtitle={
          isLoading
            ? "Loading your returns…"
            : `${returns.length} return${returns.length === 1 ? "" : "s"} on your account.`
        }
      />

      {isLoading ? (
        <div className="space-y-3" aria-busy>
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="bg-card border-brand-border animate-pulse rounded-2xl border p-5"
            >
              <div className="bg-muted-foreground/25 mb-4 h-4 w-40 rounded" />
              <div className="bg-muted-foreground/25 h-3 w-56 rounded" />
            </div>
          ))}
        </div>
      ) : returns.length === 0 ? (
        <div className="py-14 text-center">
          <RotateCcw
            size={40}
            className="text-muted-foreground/30 mx-auto mb-3"
            aria-hidden
          />
          <p className="font-body text-muted-foreground text-sm">
            You have no returns
          </p>
          <Link
            to="/account/orders"
            className="bg-brand-orange text-primary-foreground font-body mt-5 inline-block rounded-full px-6 py-3 text-sm font-semibold"
          >
            View your orders
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {returns.map((item) => (
            <ReturnCard key={item._id} item={item} />
          ))}
        </div>
      )}

      {isFetchingNextPage ? (
        <p
          className="font-body text-muted-foreground py-6 text-center text-sm"
          aria-live="polite"
        >
          Loading more returns…
        </p>
      ) : null}

      {hasNextPage ? (
        <div ref={loadMoreRef} className="h-4 w-full" aria-hidden="true" />
      ) : null}
    </>
  );
}
