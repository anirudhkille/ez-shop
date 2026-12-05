import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  formatCurrency,
  RETURN_CONDITION_LABELS,
  RETURN_ITEM_RESTOCK_LABELS,
  RETURN_REASON_LABELS,
} from "@/features/returns/return-utils";

import type { IReturnItem, IReturnRequest } from "@/types";

function itemImage(item: IReturnItem) {
  if (item.productImage) return item.productImage;
  if (item.product && typeof item.product === "object") {
    return item.product.image;
  }

  return undefined;
}

function itemName(item: IReturnItem) {
  if (item.productName) return item.productName;
  if (item.product && typeof item.product === "object") {
    return item.product.name || "Product";
  }

  return "Product";
}

function variantLabel(item: IReturnItem) {
  return [item.color, item.size, item.sku ? `SKU ${item.sku}` : undefined]
    .filter(Boolean)
    .join(" · ");
}

function restockBadgeClass(restock: IReturnItem["restock"]) {
  if (restock === "done")
    return "border-transparent bg-success/10 text-success";
  if (restock === "failed") {
    return "border-transparent bg-destructive/10 text-destructive";
  }
  return "border-transparent bg-muted text-muted-foreground";
}

function ReturnItemPhotos({ photos }: { photos: string[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {photos.map((photo, index) => (
        <a
          key={photo}
          href={photo}
          target="_blank"
          rel="noreferrer"
          className="block"
        >
          <Image
            src={photo}
            alt={`Return photo ${index + 1}`}
            width={56}
            height={56}
            className="h-14 w-14 rounded-none border border-border object-cover"
          />
        </a>
      ))}
    </div>
  );
}

function ReturnItemRow({ item }: { item: IReturnItem }) {
  const src = itemImage(item);

  return (
    <div className="rounded-none border border-border p-4">
      <div className="flex gap-3">
        {src ? (
          <Image
            src={src}
            alt={itemName(item)}
            width={64}
            height={64}
            className="h-16 w-16 shrink-0 rounded-none border border-border object-cover"
          />
        ) : (
          <div className="h-16 w-16 shrink-0 rounded-none border border-border bg-muted" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-medium">{itemName(item)}</p>
              {variantLabel(item) ? (
                <p className="text-xs text-muted-foreground">
                  {variantLabel(item)}
                </p>
              ) : null}
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {item.orderLineId}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold">
                {formatCurrency(item.refundAmount)}
              </p>
              <p className="text-xs text-muted-foreground">refund</p>
            </div>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Quantity</dt>
              <dd>
                {item.quantity} of {item.orderedQuantity}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Unit price</dt>
              <dd>{formatCurrency(item.unitPrice)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Gross</dt>
              <dd>{formatCurrency(item.grossAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Discount</dt>
              <dd>{formatCurrency(item.allocatedDiscount)}</dd>
            </div>
          </dl>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline">
              {RETURN_CONDITION_LABELS[item.condition]}
            </Badge>
            <Badge variant="outline">{RETURN_REASON_LABELS[item.reason]}</Badge>
            <Badge
              variant="outline"
              className={restockBadgeClass(item.restock)}
            >
              {RETURN_ITEM_RESTOCK_LABELS[item.restock]}
            </Badge>
          </div>

          {item.restockNote ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {item.restockNote}
            </p>
          ) : null}

          {item.photos && item.photos.length > 0 ? (
            <ReturnItemPhotos photos={item.photos} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function ReturnItemsCard({ request }: { request: IReturnRequest }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Return items</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {request.items.map((item) => (
          <ReturnItemRow key={item.orderLineId} item={item} />
        ))}
      </CardContent>
    </Card>
  );
}
