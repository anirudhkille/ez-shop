"use client";

import * as React from "react";

import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { AuditLogFilters } from "@/features/audit/types";

const FILTER_KEYS: Array<keyof AuditLogFilters> = [
  "action",
  "entityType",
  "entityId",
  "actor",
  "from",
  "to",
];

interface FilterFieldProps {
  id: string;
  label: string;
  type?: "text" | "date";
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}

function FilterField({
  id,
  label,
  type = "text",
  placeholder,
  value,
  onChange,
}: FilterFieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block font-body text-[13px] font-medium text-foreground"
      >
        {label}
      </label>
      <Input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

interface AuditFiltersProps {
  initial: AuditLogFilters;
  limit: number;
}

function buildQuery(filters: AuditLogFilters, limit: number) {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key]?.trim();
    if (value) params.set(key, value);
  }
  if (limit) params.set("limit", String(limit));
  return params.toString();
}

export function AuditFilters({ initial, limit }: AuditFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [values, setValues] = React.useState<AuditLogFilters>(initial);
  const [isPending, startTransition] = React.useTransition();

  const setField = (key: keyof AuditLogFilters, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const navigate = (next: AuditLogFilters) => {
    const query = buildQuery(next, limit);
    startTransition(() => {
      router.push(`${pathname}${query ? `?${query}` : ""}`);
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigate(values);
  };

  const handleClear = () => {
    setValues({});
    navigate({});
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={isPending}
      className="rounded-none border border-border bg-card p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <FilterField
          id="audit-action"
          label="Action"
          placeholder="e.g. order.status.updated"
          value={values.action ?? ""}
          onChange={(value) => setField("action", value)}
        />
        <FilterField
          id="audit-entity-type"
          label="Entity type"
          placeholder="e.g. order"
          value={values.entityType ?? ""}
          onChange={(value) => setField("entityType", value)}
        />
        <FilterField
          id="audit-entity-id"
          label="Entity ID"
          placeholder="Order or return ID"
          value={values.entityId ?? ""}
          onChange={(value) => setField("entityId", value)}
        />
        <FilterField
          id="audit-actor"
          label="Actor"
          placeholder="Admin email or ID"
          value={values.actor ?? ""}
          onChange={(value) => setField("actor", value)}
        />
        <FilterField
          id="audit-from"
          label="From date"
          type="date"
          value={values.from ?? ""}
          onChange={(value) => setField("from", value)}
        />
        <FilterField
          id="audit-to"
          label="To date"
          type="date"
          value={values.to ?? ""}
          onChange={(value) => setField("to", value)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="font-body text-xs text-muted-foreground">
          Dates are inclusive UTC days.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Applying..." : "Apply filters"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleClear}
            disabled={isPending}
          >
            Clear filters
          </Button>
        </div>
      </div>
    </form>
  );
}
