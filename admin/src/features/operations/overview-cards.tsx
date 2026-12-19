import {
  CircleX,
  ClipboardList,
  CreditCard,
  FileClock,
  PackageSearch,
  RotateCcw,
  ShoppingCart,
  Undo2,
} from "lucide-react";

import { StatCard } from "@/features/operations/stat-card";
import type { OperationsOverview } from "@/features/operations/types";

export function OverviewCards({ overview }: { overview: OperationsOverview }) {
  const { orders, returns, audit } = overview;

  const cards = [
    {
      label: "Attention orders",
      value: orders.attention,
      hint: `${orders.total.toLocaleString("en-IN")} orders total`,
      icon: ClipboardList,
    },
    {
      label: "Stock conflicts",
      value: orders.stockConflict,
      hint: "Paid orders missing stock",
      icon: PackageSearch,
    },
    {
      label: "Stale card payments",
      value: orders.stalePendingCard,
      hint: `Pending for over ${overview.staleCardCutoffMinutes} minutes`,
      icon: CreditCard,
    },
    {
      label: "Failed payments",
      value: orders.byPaymentStatus.failed,
      hint: "Orders marked payment failed",
      icon: CircleX,
    },
    {
      label: "Active returns",
      value: returns.active,
      hint: "Requested, approved or received",
      icon: RotateCcw,
    },
    {
      label: "Failed returns",
      value: returns.failed,
      hint: "Refund or restock needs recovery",
      icon: Undo2,
    },
    {
      label: "Recent audit events",
      value: audit.recentCount,
      hint: `Last ${audit.windowHours} hours`,
      icon: FileClock,
    },
    {
      label: "Total orders",
      value: orders.total,
      hint: "All time",
      icon: ShoppingCart,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <StatCard
          key={card.label}
          label={card.label}
          value={card.value}
          hint={card.hint}
          icon={card.icon}
        />
      ))}
    </div>
  );
}
