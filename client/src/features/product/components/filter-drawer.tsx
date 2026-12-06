import { useState } from "react";

import { X } from "lucide-react";

import { cn } from "@/shared/lib/utils";

import { useProductFacets } from "../hooks/use-product";
import { PRICE_MIN } from "../lib/constants";
import {
  countActiveFilters,
  defaultFilters,
  type FilterState,
  priceCeiling,
} from "../lib/filters";
import { FilterSections } from "./filter-sections";

interface FilterDrawerProps {
  filters: FilterState;
  onApply: (filters: FilterState) => void;
  activeCount: number;
}

export function FilterDrawer({
  filters,
  onApply,
  activeCount,
}: FilterDrawerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterState>(filters);
  const { data: facets } = useProductFacets();
  const [, priceMax] = priceCeiling(facets?.price.max);
  const draftActiveCount = countActiveFilters(draft, priceMax);

  const handleOpen = () => {
    setDraft(filters);
    setOpen(true);
  };

  const handleApply = () => {
    onApply(draft);
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={handleOpen}
        className="border-brand-border bg-card font-body text-foreground hover:border-brand-orange/50 relative flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors duration-150"
      >
        Filters
        {activeCount > 0 && (
          <span className="bg-brand-orange font-body absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <button
          type="button"
          aria-label="Close filters"
          className="bg-foreground/40 fixed inset-0 z-40"
          onClick={() => setOpen(false)}
        />
      )}

      <div
        className={cn(
          "bg-card fixed inset-0 z-50 flex flex-col transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="border-brand-border flex shrink-0 items-center justify-between border-b px-6 py-4">
          <span className="font-display text-foreground text-lg font-bold tracking-widest uppercase">
            Filters
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close filters"
            className="bg-muted text-muted-foreground hover:text-foreground flex h-8 w-8 items-center justify-center rounded-full transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="scrollbar-hide flex-1 px-6">
          <FilterSections
            filters={draft}
            onChange={setDraft}
            variant="drawer"
          />
          <div className="h-4" />
        </div>

        <div className="border-brand-border pb-safe flex shrink-0 gap-3 border-t p-4">
          <button
            onClick={() =>
              setDraft({ ...defaultFilters, priceRange: [PRICE_MIN, priceMax] })
            }
            className="border-brand-border font-body text-muted-foreground hover:text-foreground hover:border-brand-foreground flex-1 rounded-full border py-3 text-sm font-semibold transition-colors duration-150"
          >
            Clear All
          </button>
          <button
            onClick={handleApply}
            className="bg-brand-orange font-body flex-2 rounded-full py-3 text-sm font-semibold text-white transition-[background-color,opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98]"
          >
            Apply Filters
            {draftActiveCount > 0 ? ` (${draftActiveCount})` : ""}
          </button>
        </div>
      </div>
    </>
  );
}
