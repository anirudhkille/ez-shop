import { MAX_PAGE_SIZE } from "@/lib/pagination";
import { serverFetch } from "@/lib/server-api";

import { Separator } from "@/components/ui/separator";

import { Pagination } from "@/components/shared/pagination";
import { PageHeading } from "@/components/shared/page-heading";

import { AuditErrorState } from "@/features/audit/audit-error-state";
import { AuditFilters } from "@/features/audit/audit-filters";
import { AuditTable } from "@/features/audit/audit-table";
import type {
  AuditLogFilters,
  AuditLogsPayload,
  IAuditLog,
} from "@/features/audit/types";

export const metadata = {
  title: "Audit Trail | Dashboard - EZ Shop Admin",
};

interface PageProps {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    action?: string;
    entityType?: string;
    entityId?: string;
    actor?: string;
    from?: string;
    to?: string;
  }>;
}

interface AuditPageData {
  payload: AuditLogsPayload | null;
  error?: string;
}

const FILTER_KEYS = [
  "action",
  "entityType",
  "entityId",
  "actor",
  "from",
  "to",
] as const;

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

async function fetchAuditLogs(
  query: URLSearchParams,
): Promise<AuditPageData> {
  try {
    const response = await serverFetch(
      `/api/admin/ops/audit-logs?${query.toString()}`,
      { cache: "no-store" },
    );

    if (!response.ok) {
      return { payload: null, error: await readErrorMessage(response) };
    }

    const payload = (await response.json()) as AuditLogsPayload;
    if (payload.success === false) {
      return {
        payload: null,
        error: payload.message || "Could not load audit logs",
      };
    }

    return { payload };
  } catch (error) {
    console.error("Audit logs failed to load", error);
    return {
      payload: null,
      error: "The audit log service could not be reached.",
    };
  }
}

function collectFilters(
  sp: Record<string, string | undefined>,
): AuditLogFilters {
  const filters: AuditLogFilters = {};
  for (const key of FILTER_KEYS) {
    const value = sp[key]?.trim();
    if (value) filters[key] = value;
  }
  return filters;
}

function buildAuditQuery(
  filters: AuditLogFilters,
  page: number,
  limit: number,
) {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  return query;
}

function buildFilterKey(filters: AuditLogFilters, limit: number) {
  const values = FILTER_KEYS.map((key) => filters[key] ?? "");
  return [...values, String(limit)].join("|");
}

export default async function Page({ searchParams }: PageProps) {
  const sp = await searchParams;
  const page = parsePositiveInt(sp.page, 1);
  const limit = Math.min(parsePositiveInt(sp.limit, 10), MAX_PAGE_SIZE);
  const filters = collectFilters(sp);
  const hasFilters = Object.keys(filters).length > 0;

  const { payload, error } = await fetchAuditLogs(
    buildAuditQuery(filters, page, limit),
  );
  const items = payload?.data ?? [];
  const pagination = payload?.pagination;
  const filterKey = buildFilterKey(filters, limit);

  return (
    <div className="space-y-5">
      <PageHeading
        title="Audit Trail"
        description="Chronological record of admin actions across the store"
      />

      <Separator />

      <AuditFilters key={filterKey} initial={filters} limit={limit} />

      {error ? (
        <AuditErrorState message={error} />
      ) : (
        <AuditResults
          items={items}
          pagination={pagination}
          hasFilters={hasFilters}
        />
      )}
    </div>
  );
}

interface AuditResultsProps {
  items: IAuditLog[];
  pagination: AuditLogsPayload["pagination"];
  hasFilters: boolean;
}

function AuditResults({ items, pagination, hasFilters }: AuditResultsProps) {
  return (
    <>
      <AuditTable items={items} hasFilters={hasFilters} />
      {pagination && pagination.total > 0 ? (
        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
        />
      ) : null}
    </>
  );
}
