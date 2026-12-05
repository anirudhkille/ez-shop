"use client";

import * as React from "react";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type FilterOption = { label: string; value: string };

type Props = {
  searchPlaceholder: string;
  filters?: {
    key: string;
    label: string;
    options: FilterOption[];
    allLabel: string;
  }[];
  /** Optional inclusive date range written to `from` and `to` URL params. */
  dateRange?: {
    label: string;
    fromKey?: string;
    toKey?: string;
  };
};

interface DateRangeInputsProps {
  label: string;
  fromKey: string;
  toKey: string;
  from: string;
  to: string;
  onApply: (key: string, value: string) => void;
}

function DateRangeInputs({
  label,
  fromKey,
  toKey,
  from,
  to,
  onApply,
}: DateRangeInputsProps) {
  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="date"
        aria-label={`${label} from`}
        value={from}
        onChange={(event) => onApply(fromKey, event.target.value)}
        className="w-[150px]"
      />
      <span className="text-xs text-muted-foreground">to</span>
      <Input
        type="date"
        aria-label={`${label} to`}
        value={to}
        onChange={(event) => onApply(toKey, event.target.value)}
        className="w-[150px]"
      />
    </div>
  );
}

function hasDateRange(
  searchParams: ReturnType<typeof useSearchParams>,
  fromKey: string,
  toKey: string
) {
  return Boolean(searchParams.get(fromKey) || searchParams.get(toKey));
}

function toolbarIsActive(
  search: string,
  searchParams: ReturnType<typeof useSearchParams>,
  filterKeys: string[],
  rangeActive: boolean
) {
  if (search) return true;
  if (rangeActive) return true;
  return filterKeys.some((key) => Boolean(searchParams.get(key)));
}

interface FilterSelectProps {
  filter: NonNullable<Props["filters"]>[number];
  value: string;
  onChange: (key: string, value: string) => void;
}

function FilterSelect({ filter, value, onChange }: FilterSelectProps) {
  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(filter.key, next === "all" ? "" : next)}
    >
      <SelectTrigger aria-label={filter.label} className="w-[170px]">
        <SelectValue placeholder={filter.label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{filter.allLabel}</SelectItem>
        {filter.options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ClearFiltersButton({
  active,
  onClear,
}: {
  active: boolean;
  onClear: () => void;
}) {
  if (!active) return null;

  return (
    <Button variant="ghost" onClick={onClear}>
      <X className="size-4" />
      Clear
    </Button>
  );
}

/**
 * Search and filters write to the URL rather than local state, so the server
 * component page re-queries with them and the view survives a refresh or a
 * shared link.
 */
export function TableToolbar({
  searchPlaceholder,
  filters = [],
  dateRange,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const fromKey = dateRange?.fromKey ?? "from";
  const toKey = dateRange?.toKey ?? "to";

  // Any filter change invalidates the current page number.
  const apply = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");

    if (value) params.set(key, value);
    else params.delete(key);

    router.push(`${pathname}?${params.toString()}`);
  };

  const [term, setTerm] = React.useState(search);
  const [lastSearch, setLastSearch] = React.useState(search);

  if (search !== lastSearch) {
    setLastSearch(search);
    setTerm(search);
  }

  React.useEffect(() => {
    if (term === search) return;

    const timer = setTimeout(() => apply("search", term), 350);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react/exhaustive-deps
  }, [term]);

  const rangeActive = dateRange
    ? hasDateRange(searchParams, fromKey, toKey)
    : false;
  const active = toolbarIsActive(
    search,
    searchParams,
    filters.map((filter) => filter.key),
    rangeActive
  );

  const clearFilters = () => {
    const params = new URLSearchParams();
    const limit = searchParams.get("limit");
    if (limit) params.set("limit", limit);
    router.push(`${pathname}${params.toString() ? `?${params}` : ""}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="pl-9"
        />
      </div>

      {filters.map((filter) => (
        <FilterSelect
          key={filter.key}
          filter={filter}
          value={searchParams.get(filter.key) ?? "all"}
          onChange={apply}
        />
      ))}

      {dateRange ? (
        <DateRangeInputs
          label={dateRange.label}
          fromKey={fromKey}
          toKey={toKey}
          from={searchParams.get(fromKey) ?? ""}
          to={searchParams.get(toKey) ?? ""}
          onApply={apply}
        />
      ) : null}

      <ClearFiltersButton active={active} onClear={clearFilters} />
    </div>
  );
}
