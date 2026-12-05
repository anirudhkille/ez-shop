"use client";

import { DataTable } from "@/components/shared/data-table";
import { TableToolbar } from "@/components/shared/table-toolbar";

import type { ICategory, IPagination, IProduct } from "@/types";

import { columns } from "./product-column";

interface ProductTableProps {
  data: IProduct[];
  pagination?: IPagination;
  categories: ICategory[];
}

export function ProductTable({
  data,
  pagination,
  categories,
}: ProductTableProps) {
  return (
    <DataTable
      columns={columns}
      data={data}
      pagination={pagination}
      toolbar={
        <TableToolbar
          searchPlaceholder="Search product name, slug or tag"
          filters={[
            {
              key: "category",
              label: "Category",
              allLabel: "All categories",
              options: categories.map((category) => ({
                label: category.name,
                value: category._id,
              })),
            },
            {
              key: "publish",
              label: "Published",
              allLabel: "All",
              options: [
                { label: "Published", value: "true" },
                { label: "Unpublished", value: "false" },
              ],
            },
            {
              key: "gender",
              label: "Gender",
              allLabel: "All genders",
              options: [
                { label: "Men", value: "men" },
                { label: "Women", value: "women" },
                { label: "Unisex", value: "unisex" },
              ],
            },
          ]}
        />
      }
    />
  );
}
