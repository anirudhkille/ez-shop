import {
  Boxes,
  CircleCheck,
  ClipboardList,
  IndianRupee,
  Layers,
  PackageX,
  TrendingDown,
  TriangleAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";

import type { InventoryOverview } from "./inventory-types";
import {
  formatComputedAt,
  formatCurrency,
  formatInteger,
} from "./inventory-utils";

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  hintClass?: string;
}

function StatCard({ label, value, hint, icon: Icon, hintClass }: StatCardProps) {
  return (
    <Card className="rounded-none border-border p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-body text-xs font-medium tracking-wider text-muted-foreground uppercase">
            {label}
          </div>
          <div className="mt-2 truncate font-display text-3xl leading-none font-bold tabular-nums text-foreground">
            {value}
          </div>
          <div
            className={
              hintClass
                ? `mt-2 font-body text-xs ${hintClass}`
                : "mt-2 font-body text-xs text-muted-foreground"
            }
          >
            {hint}
          </div>
        </div>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-none bg-muted text-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
    </Card>
  );
}

export function InventoryOverviewCards({
  overview,
}: {
  overview: InventoryOverview;
}) {
  const { thresholds } = overview;
  const cards: StatCardProps[] = [
    {
      label: "Total SKUs",
      value: formatInteger(overview.totalSkus),
      hint: `${formatInteger(overview.totalProducts)} products · ${formatInteger(overview.totalUnits)} units`,
      icon: Boxes,
    },
    {
      label: "Stock value",
      value: formatCurrency(overview.stockValue),
      hint: "At effective selling price",
      icon: IndianRupee,
    },
    {
      label: "Low stock",
      value: formatInteger(overview.lowStockCount),
      hint: `At or below ${thresholds.lowStockThreshold} units`,
      icon: TriangleAlert,
      hintClass:
        overview.lowStockCount > 0
          ? "text-warning"
          : "text-muted-foreground",
    },
    {
      label: "Out of stock",
      value: formatInteger(overview.outOfStockCount),
      hint: "Zero units available",
      icon: PackageX,
      hintClass:
        overview.outOfStockCount > 0
          ? "text-destructive"
          : "text-muted-foreground",
    },
    {
      label: "Stockout risk",
      value: formatInteger(overview.stockoutRiskCount),
      hint: `In stock, cover ≤ ${thresholds.leadTimeDays} days`,
      icon: TrendingDown,
      hintClass:
        overview.stockoutRiskCount > 0
          ? "text-warning"
          : "text-muted-foreground",
    },
    {
      label: "Overstock",
      value: formatInteger(overview.overstockCount),
      hint: `Cover > ${thresholds.overstockDays} days or no sales`,
      icon: Layers,
    },
    {
      label: "Healthy",
      value: formatInteger(overview.healthyCount),
      hint: "Stock above low threshold, cover in band",
      icon: CircleCheck,
      hintClass:
        overview.healthyCount > 0 ? "text-success" : "text-muted-foreground",
    },
    {
      label: "Reorder needed",
      value: formatInteger(overview.reorderUnits),
      hint: `Estimated ${formatCurrency(overview.reorderValue)}`,
      icon: ClipboardList,
    },
  ];

  return (
    <section className="space-y-3" aria-label="Inventory overview">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-xs text-muted-foreground">
        <span>Last computed {formatComputedAt(overview.computedAt)}</span>
        <span aria-hidden>·</span>
        <span>
          Velocity window {overview.window.days}d · target{" "}
          {thresholds.targetDays}d + {thresholds.safetyDays}d safety
        </span>
        <span aria-hidden>·</span>
        <span>Overstock &gt; {thresholds.overstockDays}d cover</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>
    </section>
  );
}
