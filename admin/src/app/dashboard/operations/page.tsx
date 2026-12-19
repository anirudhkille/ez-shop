import { MAX_PAGE_SIZE } from "@/lib/pagination";
import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import { PageHeading } from "@/components/shared/page-heading";

import { AttentionTable } from "@/features/operations/attention-table";
import { OperationsErrorState } from "@/features/operations/errors";
import { OverviewCards } from "@/features/operations/overview-cards";
import {
  PipelinePanel,
  RecentAuditPanel,
} from "@/features/operations/overview-panels";
import type {
  AttentionOrdersPayload,
  OperationsOverview,
  OverviewPayload,
} from "@/features/operations/types";

export const metadata = {
  title: "Operations | Dashboard - EZ Shop Admin",
};

interface PageProps {
  searchParams: Promise<{
    page?: string;
    limit?: string;
  }>;
}

interface OperationsPageData {
  overview: OperationsOverview | null;
  attention: AttentionOrdersPayload | null;
  error?: string;
}

function parsePositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.trunc(parsed);
}

async function readErrorMessage(response: Response) {
  try {
    const body = (await response.json()) as { message?: string };
    return body.message || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

async function fetchOperationsData(
  query: URLSearchParams,
): Promise<OperationsPageData> {
  try {
    const [overviewRes, attentionRes] = await Promise.all([
      serverFetch("/api/admin/ops/overview", { cache: "no-store" }),
      serverFetch(`/api/admin/ops/orders/attention?${query.toString()}`, {
        cache: "no-store",
      }),
    ]);

    if (!overviewRes.ok) {
      return {
        overview: null,
        attention: null,
        error: await readErrorMessage(overviewRes),
      };
    }
    if (!attentionRes.ok) {
      return {
        overview: null,
        attention: null,
        error: await readErrorMessage(attentionRes),
      };
    }

    const overviewPayload = (await overviewRes.json()) as OverviewPayload;
    const attentionPayload =
      (await attentionRes.json()) as AttentionOrdersPayload;

    if (
      overviewPayload.success === false ||
      !overviewPayload.data ||
      attentionPayload.success === false
    ) {
      return {
        overview: null,
        attention: null,
        error:
          overviewPayload.message ||
          attentionPayload.message ||
          "Could not load operations data",
      };
    }

    return {
      overview: overviewPayload.data,
      attention: attentionPayload,
    };
  } catch (error) {
    console.error("Operations data failed to load", error);
    return {
      overview: null,
      attention: null,
      error: "The operations service could not be reached.",
    };
  }
}

export default async function Page({ searchParams }: PageProps) {
  const sp = await searchParams;
  const page = parsePositiveInt(sp.page, 1);
  const limit = Math.min(parsePositiveInt(sp.limit, 10), MAX_PAGE_SIZE);
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const { overview, attention, error } = await fetchOperationsData(query);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Operations"
        description="Monitor orders needing attention and update fulfillment in bulk"
      />

      <Separator />

      {error || !overview ? (
        <OperationsErrorState message={error} />
      ) : (
        <>
          <OverviewCards overview={overview} />

          <AttentionTable
            items={attention?.data ?? []}
            pagination={attention?.pagination}
            staleCardCutoffMinutes={overview.staleCardCutoffMinutes}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <PipelinePanel overview={overview} />
            <RecentAuditPanel audit={overview.audit} />
          </div>
        </>
      )}
    </div>
  );
}
