import React from "react";

import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import ReturnDetail from "@/features/returns/return-detail";

import type { IReturnRequest } from "@/types";

export const metadata = {
  title: "Return Details | Dashboard - EZ Shop Admin",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;
  const data = await serverFetch(`/api/returns/${id}`, { cache: "no-store" });
  const result = await data.json();

  if (!result.success) {
    return <div>Return not found</div>;
  }

  return (
    <div className="space-y-5">
      <Separator />
      <ReturnDetail request={result.data as IReturnRequest} />
    </div>
  );
}
