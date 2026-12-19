"use client";

import { DataTable } from "@/components/shared/data-table";

import type { ICategory, IPagination } from "@/types";

import { columns } from "./category-column";

type CategoryTableProps = {
  data: ICategory[];
  pagination?: IPagination;
}

export default function CategoryTable({
  data,
  pagination,
}: CategoryTableProps) {
  return <DataTable columns={columns} data={data} pagination={pagination} />;
}
