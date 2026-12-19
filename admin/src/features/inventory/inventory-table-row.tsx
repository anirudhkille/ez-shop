import Image from "next/image";
import Link from "next/link";

import { Package } from "lucide-react";

import { TableCell, TableRow } from "@/components/ui/table";

import type { InventoryRow } from "./inventory-types";
import { InventoryStatusPill } from "./inventory-status-pill";
import {
  formatDaysOfCover,
  formatUnits,
  formatVelocity,
} from "./inventory-utils";

const cellClass = "px-3 py-2.5";

function ProductCell({ row }: { row: InventoryRow }) {
  return (
    <div className="flex min-w-[220px] items-center gap-3">
      {row.image ? (
        <Image
          src={row.image}
          alt={row.productName}
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-none border border-border object-cover"
        />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-none border border-border bg-muted text-muted-foreground">
          <Package className="size-4" aria-hidden />
        </span>
      )}
      <div className="min-w-0">
        <Link
          href={`/dashboard/products/${row.productId}`}
          className="block truncate font-body text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          {row.productName}
        </Link>
        <div className="truncate font-body text-xs text-muted-foreground">
          /{row.slug || "—"}
        </div>
      </div>
    </div>
  );
}

export function InventoryTableRow({ row }: { row: InventoryRow }) {
  return (
    <TableRow>
      <TableCell className={cellClass}>
        <ProductCell row={row} />
      </TableCell>
      <TableCell className={`${cellClass} font-body text-sm text-foreground`}>
        {row.color ?? (
          <span className="text-muted-foreground">Product level</span>
        )}
      </TableCell>
      <TableCell className={`${cellClass} font-body text-sm text-foreground`}>
        {row.size ?? (
          <span className="text-muted-foreground">One size</span>
        )}
      </TableCell>
      <TableCell
        className={`${cellClass} font-mono text-xs text-muted-foreground`}
      >
        {row.sku}
      </TableCell>
      <TableCell
        className={`${cellClass} text-right font-body text-sm font-medium tabular-nums text-foreground`}
      >
        {formatUnits(row.stock)}
      </TableCell>
      <TableCell
        className={`${cellClass} text-right font-body text-sm tabular-nums text-foreground`}
      >
        {formatUnits(row.unitsSold)}
      </TableCell>
      <TableCell
        className={`${cellClass} text-right font-body text-sm tabular-nums text-muted-foreground`}
      >
        {formatVelocity(row.velocity)}
      </TableCell>
      <TableCell
        className={`${cellClass} text-right font-body text-sm tabular-nums text-foreground`}
        title={
          row.daysOfCover === null ? "No sales in the window" : undefined
        }
      >
        {formatDaysOfCover(row.daysOfCover)}
      </TableCell>
      <TableCell className={cellClass}>
        <div className="flex min-w-[120px] flex-col items-start gap-1">
          <InventoryStatusPill status={row.status} />
          {row.stockoutRisk ? (
            <span className="font-body text-[11px] text-warning">
              Stockout risk
            </span>
          ) : null}
        </div>
      </TableCell>
      <TableCell
        className={`${cellClass} text-right font-body text-sm tabular-nums ${
          row.suggestedReorder > 0
            ? "font-medium text-foreground"
            : "text-muted-foreground"
        }`}
      >
        {row.suggestedReorder > 0 ? formatUnits(row.suggestedReorder) : "—"}
      </TableCell>
    </TableRow>
  );
}
