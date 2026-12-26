import { PackageSearch } from "lucide-react";

import { LinkButton } from "@/components/ui/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Pagination } from "@/components/shared/pagination";
import { TableToolbar } from "@/components/shared/table-toolbar";

import type { IPagination } from "@/types";

import { InventoryTableRow } from "./inventory-table-row";
import type { InventoryMeta, InventoryRow } from "./inventory-types";
import {
  formatComputedAt,
  INVENTORY_FILTER_OPTIONS,
} from "./inventory-utils";

type InventoryTableProps = {
  rows: InventoryRow[];
  pagination?: IPagination;
  meta?: InventoryMeta;
  hasActiveFilters?: boolean;
}

function EmptyTableState({
  hasActiveFilters,
}: {
  hasActiveFilters?: boolean;
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={10} className="h-48 text-center">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-1.5">
          <PackageSearch
            className="mb-1 size-6 text-muted-foreground"
            aria-hidden
          />
          <div className="font-display text-lg font-semibold text-foreground">
            No stock rows found
          </div>
          <p className="font-body text-sm text-muted-foreground">
            {hasActiveFilters
              ? "No published SKUs match the current search and status filter."
              : "Published products with stock will appear here once they are added."}
          </p>
          {hasActiveFilters ? (
            <LinkButton
              href="/dashboard/inventory"
              variant="secondary"
              size="sm"
              className="mt-2"
            >
              Clear filters
            </LinkButton>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}

export function InventoryTable({
  rows,
  pagination,
  meta,
  hasActiveFilters,
}: InventoryTableProps) {
  const windowDays = meta?.window.days ?? 30;
  const computedAt = meta?.computedAt;

  return (
    <section className="space-y-3" aria-label="Stock health">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-display text-xl font-semibold text-foreground">
            Stock health
          </h3>
          <p className="font-body text-xs text-muted-foreground">
            Published SKUs ordered by risk and days of cover
            {computedAt ? ` · computed ${formatComputedAt(computedAt)}` : ""}
          </p>
        </div>
      </div>

      <TableToolbar
        searchPlaceholder="Search product, SKU, color or size"
        filters={[
          {
            key: "status",
            label: "Stock status",
            allLabel: "All statuses",
            options: INVENTORY_FILTER_OPTIONS,
          },
        ]}
      />

      <div className="overflow-hidden rounded-none border border-border">
        <div className="overflow-x-auto scrollbar-hide">
          <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-3">Product</TableHead>
              <TableHead className="px-3">Variant</TableHead>
              <TableHead className="px-3">Size</TableHead>
              <TableHead className="px-3">SKU</TableHead>
              <TableHead className="px-3 text-right">Stock</TableHead>
              <TableHead className="px-3 text-right">
                Sold ({windowDays}d)
              </TableHead>
              <TableHead className="px-3 text-right">Velocity</TableHead>
              <TableHead className="px-3 text-right">Days cover</TableHead>
              <TableHead className="px-3">Status</TableHead>
              <TableHead className="px-3 text-right">Reorder</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <EmptyTableState hasActiveFilters={hasActiveFilters} />
            ) : (
              rows.map((row) => <InventoryTableRow key={row.key} row={row} />)
            )}
          </TableBody>
        </Table>
        </div>
      </div>

      {pagination ? (
        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
        />
      ) : null}
    </section>
  );
}
