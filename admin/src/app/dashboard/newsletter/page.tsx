import React from "react";

import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import { PageHeading } from "@/components/shared/page-heading";

import SubscriberTable from "@/features/newsletter/subscriber-table";

import type { INewsletterSubscriber, IPaginatedResponse } from "@/types";

export const metadata = {
  title: "Newsletter | Dashboard - EZ Shop Admin",
};

interface PageProps {
  searchParams: Promise<{ page?: string; limit?: string }>;
}

export default async function Page({ searchParams }: PageProps) {
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);
  const limit = Math.max(Number(sp.limit) || 10, 1);

  const data = await serverFetch(
    `/api/newsletter?page=${page}&limit=${limit}`,
    {
      cache: "no-store",
    }
  );

  if (!data.ok) {
    return <div>Could not load subscribers</div>;
  }

  const subscribers: IPaginatedResponse<INewsletterSubscriber> =
    await data.json();

  return (
    <div className="space-y-5">
      <PageHeading
        title="Newsletter"
        description="People who signed up for marketing emails"
      />

      <Separator />
      <SubscriberTable
        data={subscribers.data || []}
        pagination={subscribers.pagination}
      />
    </div>
  );
}
