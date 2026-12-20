import { MAX_PAGE_SIZE } from "@/lib/pagination";
import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import { PageHeading } from "@/components/shared/page-heading";

import { InventoryErrorState } from "@/features/inventory/inventory-error-state";
import { InventoryOverviewCards } from "@/features/inventory/inventory-overview";
import { InventoryTable } from "@/features/inventory/inventory-table";
import type {
  InventoryApiResponse,
  InventoryOverview,
  InventoryStockResponse,
} from "@/features/inventory/inventory-types";

export const metadata = {
  title: "Inventory | Dashboard - EZ Shop Admin",
};

const VALID_STATUSES = new Set(["out", "low", "overstock", "healthy"]);
const DEFAULT_LIMIT = 20;

type PageProps = {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    status?: string;
    search?: string;
  }>;
}

type LoadInventoryResult = {
  overview?: InventoryOverview;
  stock?: InventoryStockResponse;
  error?: string;
}

async function loadInventory(query: URLSearchParams): Promise<LoadInventoryResult> {
  try {
    const [overviewRes, stockRes] = await Promise.all([
      serverFetch("/api/admin/inventory/overview", { cache: "no-store" }),
      serverFetch(`/api/admin/inventory/stock?${query.toString()}`, {
        cache: "no-store",
      }),
    ]);

    if (!overviewRes.ok || !stockRes.ok) {
      return {
        error: `Inventory request failed (overview ${overviewRes.status}, stock ${stockRes.status}).`,
      };
    }

    const overviewBody =
      (await overviewRes.json()) as InventoryApiResponse<InventoryOverview>;
    const stockBody = (await stockRes.json()) as InventoryStockResponse;

    return { overview: overviewBody.data, stock: stockBody };
  } catch (error) {
    console.error("Inventory failed to load", error);

    return { error: "The inventory service could not be reached." };
  }
}

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;

  return Math.floor(parsed);
}

export default async function InventoryPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const page = positiveInteger(sp.page, 1);
  const limit = Math.min(
    positiveInteger(sp.limit, DEFAULT_LIMIT),
    MAX_PAGE_SIZE
  );
  const status =
    sp.status && VALID_STATUSES.has(sp.status) ? sp.status : undefined;
  const search = sp.search?.trim();

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status) query.set("status", status);
  if (search) query.set("search", search);

  const result = await loadInventory(query);
  const hasActiveFilters = Boolean(status || search);

  return (
    <div className="space-y-5">
      <PageHeading
        title="Inventory"
        description="Stock health, sell-through velocity and reorder guidance for published products"
      />

      <Separator />

      {result.error || !result.overview || !result.stock ? (
        <InventoryErrorState message={result.error} />
      ) : (
        <>
          <InventoryOverviewCards overview={result.overview} />
          <InventoryTable
            rows={result.stock.data || []}
            pagination={result.stock.pagination}
            meta={result.stock.meta}
            hasActiveFilters={hasActiveFilters}
          />
        </>
      )}
    </div>
  );
}
