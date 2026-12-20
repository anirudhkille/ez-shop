import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import { PageHeading } from "@/components/shared/page-heading";

import { UserTable } from "@/features/users/user-table";

import type { IPaginatedResponse, IUser } from "@/types";

export const metadata = {
  title: "Users | Dashboard - EZ Shop Admin",
};

type PageProps = {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    role?: string;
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
  for (const key of ["search", "role"] as const) {
    if (sp[key]) query.set(key, sp[key]!);
  }

  const data = await serverFetch(`/api/user?${query.toString()}`, {
    cache: "no-store",
  });
  if (!data.ok) {
    return <div>Could not load users</div>;
  }
  const posts: IPaginatedResponse<IUser> = await data.json();

  return (
    <div className="space-y-5">
      <PageHeading title="Users" description="Manage registered users" />

      <Separator />
      <UserTable data={posts.data || []} pagination={posts.pagination} />
    </div>
  );
}
