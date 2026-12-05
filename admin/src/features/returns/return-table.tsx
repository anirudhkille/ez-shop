"use client";

import { useRouter } from "next/navigation";

import { DataTable } from "@/components/shared/data-table";
import { TableToolbar } from "@/components/shared/table-toolbar";

import { columns } from "@/features/returns/return-column";

import type { IPagination, IReturnListItem } from "@/types";

interface ReturnTableProps {
  data: IReturnListItem[];
  pagination?: IPagination;
}

export function ReturnTable({ data, pagination }: ReturnTableProps) {
  const router = useRouter();

  return (
    <DataTable
      columns={columns}
      data={data}
      pagination={pagination}
      emptyMessage="No returns found."
      onRowClick={(item) => router.push(`/dashboard/returns/${item._id}`)}
      toolbar={
        <TableToolbar
          searchPlaceholder="Search return, order or customer"
          filters={[
            {
              key: "status",
              label: "Return status",
              allLabel: "All statuses",
              options: [
                { label: "Requested", value: "requested" },
                { label: "Approved", value: "approved" },
                { label: "Rejected", value: "rejected" },
                { label: "Received", value: "received" },
                { label: "Refunded", value: "refunded" },
                { label: "Cancelled", value: "cancelled" },
              ],
            },
          ]}
          dateRange={{ label: "Requested date" }}
        />
      }
    />
  );
}
