import Link from "next/link";

import { ScrollText } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  auditActorLabel,
  formatAuditDateTime,
  shortAuditId,
} from "@/features/audit/format";

import type { IAuditLog } from "@/features/audit/types";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function entityHref(log: IAuditLog) {
  if (!log.entityId || !OBJECT_ID_PATTERN.test(log.entityId)) return null;
  if (log.entityType === "order") {
    return `/dashboard/orders/${log.entityId}`;
  }
  if (log.entityType === "return") {
    return `/dashboard/returns/${log.entityId}`;
  }
  return null;
}

function AuditEntity({ log }: { log: IAuditLog }) {
  const href = entityHref(log);

  if (!log.entityId) {
    return (
      <span className="font-body text-sm text-muted-foreground">
        {log.entityType}
      </span>
    );
  }

  return (
    <div className="space-y-0.5">
      <div className="font-body text-xs text-muted-foreground uppercase">
        {log.entityType}
      </div>
      {href ? (
        <Link
          href={href}
          className="font-mono text-xs font-medium text-foreground underline-offset-4 hover:underline"
          title={log.entityId}
        >
          #{shortAuditId(log.entityId)}
        </Link>
      ) : (
        <span
          className="font-mono text-xs text-foreground"
          title={log.entityId}
        >
          #{shortAuditId(log.entityId)}
        </span>
      )}
    </div>
  );
}

function AuditActor({ log }: { log: IAuditLog }) {
  const label = auditActorLabel(log.actor);
  const name =
    log.actor?.name && log.actor.name !== label ? log.actor.name : null;

  return (
    <div>
      <div className="font-body text-sm text-foreground">{label}</div>
      {name ? (
        <div className="font-body text-xs text-muted-foreground">{name}</div>
      ) : null}
      {log.actor?.id ? (
        <div
          className="font-mono text-[11px] text-muted-foreground"
          title={log.actor.id}
        >
          #{shortAuditId(log.actor.id)}
        </div>
      ) : null}
    </div>
  );
}

function AuditEmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-6">
      <ScrollText className="size-6 text-muted-foreground" aria-hidden />
      <p className="font-display text-lg font-semibold text-foreground">
        No audit events found
      </p>
      <p className="max-w-md font-body text-sm text-muted-foreground">
        {hasFilters
          ? "No events match these filters. Clear them or adjust the date range."
          : "Admin actions will appear here once they are recorded."}
      </p>
      {hasFilters ? (
        <Button asChild size="sm" variant="outline" className="mt-1">
          <Link href="/dashboard/audit">Clear filters</Link>
        </Button>
      ) : null}
    </div>
  );
}

interface AuditTableProps {
  items: IAuditLog[];
  hasFilters: boolean;
}

export function AuditTable({ items, hasFilters }: AuditTableProps) {
  return (
    <div className="overflow-hidden rounded-none border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="whitespace-nowrap">Recorded</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Entity</TableHead>
            <TableHead>Actor</TableHead>
            <TableHead>Summary</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="h-40 text-center">
                <AuditEmptyState hasFilters={hasFilters} />
              </TableCell>
            </TableRow>
          ) : (
            items.map((log) => (
              <TableRow key={log._id}>
                <TableCell className="align-top whitespace-nowrap">
                  <span className="font-body text-xs text-muted-foreground">
                    {formatAuditDateTime(log.createdAt)}
                  </span>
                </TableCell>
                <TableCell className="align-top">
                  <code className="font-mono text-xs break-words text-foreground">
                    {log.action}
                  </code>
                </TableCell>
                <TableCell className="align-top">
                  <AuditEntity log={log} />
                </TableCell>
                <TableCell className="align-top">
                  <AuditActor log={log} />
                </TableCell>
                <TableCell className="max-w-[420px] min-w-[220px] align-top">
                  <p className="font-body text-sm break-words text-foreground">
                    {log.summary}
                  </p>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
