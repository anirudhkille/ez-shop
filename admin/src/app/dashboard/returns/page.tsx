import React from "react";

import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import { PageHeading } from "@/components/shared/page-heading";

import { ReturnTable } from "@/features/returns/return-table";

import type { IPaginatedResponse, IReturnListItem } from "@/types";

export const metadata = {
  title: "Returns | Dashboard - EZ Shop Admin",
};

interface PageProps {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    status?: string;
    search?: string;
    from?: string;
    to?: string;
  }>;
}

export default async function Page({ searchParams }: PageProps) {
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);
  const limit = Math.max(Number(sp.limit) || 10, 1);

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  for (const key of ["status", "search", "from", "to"] as const) {
    if (sp[key]) query.set(key, sp[key]!);
  }

  const data = await serverFetch(`/api/returns?${query.toString()}`, {
    cache: "no-store",
  });

  if (!data.ok) {
    return <div>Could not load returns</div>;
  }

  const returns: IPaginatedResponse<IReturnListItem> = await data.json();

  return (
    <div className="space-y-5">
      <PageHeading
        title="Returns"
        description="Review, receive and refund customer returns"
      />

      <Separator />
      <ReturnTable data={returns.data || []} pagination={returns.pagination} />
    </div>
  );
}
