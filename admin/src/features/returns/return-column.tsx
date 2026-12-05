"use client";

import type { MouseEvent } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { ArrowUpDown } from "lucide-react";

import { formatDate } from "@/lib/format-date";

import { Button } from "@/components/ui/button";

import { RowActions } from "@/components/shared/row-actions";
import type { AdminColumnDef } from "@/components/shared/table-features";

import { ReturnStatusPill } from "@/features/returns/return-status-pill";
import {
  formatCurrency,
  getItemCount,
  getOrderId,
  getReturnCustomer,
  shortId,
} from "@/features/returns/return-utils";

import type { IReturnListItem } from "@/types";

const stopRowNavigation = (event: MouseEvent) => {
  event.stopPropagation();
};

const ReturnRowActions = ({ item }: { item: IReturnListItem }) => {
  const router = useRouter();

  return (
    <RowActions
      actions={[
        {
          label: "View",
          onSelect: () => router.push(`/dashboard/returns/${item._id}`),
        },
      ]}
    />
  );
};

export const columns: AdminColumnDef<IReturnListItem>[] = [
  {
    accessorKey: "_id",
    header: "Return",
    cell: ({ row }) => {
      const id = row.getValue("_id") as string;
      return (
        <Link
          href={`/dashboard/returns/${id}`}
          onClick={stopRowNavigation}
          className="font-mono text-sm font-medium underline-offset-4 hover:underline"
          title={id}
        >
          #{shortId(id)}
        </Link>
      );
    },
  },
  {
    id: "order",
    header: "Order",
    cell: ({ row }) => {
      const id = getOrderId(row.original.order);
      if (!id) return <span className="text-muted-foreground">—</span>;

      return (
        <Link
          href={`/dashboard/orders/${id}`}
          onClick={stopRowNavigation}
          className="font-mono text-sm underline-offset-4 hover:underline"
          title={id}
        >
          #{shortId(id)}
        </Link>
      );
    },
  },
  {
    id: "customer",
    header: "Customer",
    cell: ({ row }) => {
      const customer = getReturnCustomer(row.original);
      return (
        <div className="min-w-[160px]">
          <div className="font-medium">{customer.name || "—"}</div>
          <div className="text-xs text-muted-foreground">
            {customer.email || "—"}
          </div>
        </div>
      );
    },
  },
  {
    id: "itemCount",
    header: "Items",
    cell: ({ row }) => <div>{getItemCount(row.original)}</div>,
  },
  {
    accessorKey: "refundTotal",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Refund
        <ArrowUpDown />
      </Button>
    ),
    cell: ({ row }) => formatCurrency(row.getValue("refundTotal") as number),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <ReturnStatusPill status={row.original.status} />,
  },
  {
    accessorKey: "requestedAt",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Requested
        <ArrowUpDown />
      </Button>
    ),
    cell: ({ row }) => (
      <div>{formatDate(row.getValue("requestedAt") as string)}</div>
    ),
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => <ReturnRowActions item={row.original} />,
  },
];
