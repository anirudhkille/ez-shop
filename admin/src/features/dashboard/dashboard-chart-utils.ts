import type { IOrder } from "@/types";

export const AXIS_TICK = { fill: "hsl(var(--muted-foreground))" };
export const GRID_STROKE = {
  stroke: "hsl(var(--border))",
  opacity: 0.6,
};
export const TOOLTIP_STYLE = {
  borderRadius: 8,
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  color: "hsl(var(--popover-foreground))",
  fontSize: 12,
};

export type TrendPoint = {
  date: string;
  label: string;
  revenue: number;
  orders: number;
};

export type TopProduct = {
  name: string;
  revenue: number;
};

export function formatINR(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

export function groupByDate(orders: IOrder[]): TrendPoint[] {
  const map = new Map<string, { revenue: number; orders: number }>();

  for (const order of orders) {
    const date = new Date(order.createdAt).toISOString().split("T")[0];
    const current = map.get(date) || { revenue: 0, orders: 0 };
    current.revenue += (order.totalAmount || 0) - (order.refundedAmount || 0);
    current.orders += 1;
    map.set(date, current);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({
      date,
      label: formatDate(date),
      ...values,
    }));
}

export function topProducts(orders: IOrder[]): TopProduct[] {
  const map = new Map<string, { name: string; revenue: number }>();

  for (const order of orders) {
    for (const item of order.products) {
      const product =
        typeof item.product === "object" && item.product !== null
          ? item.product
          : { name: "Unknown" };
      const name = (product as { name?: string }).name || "Unknown";
      const current = map.get(name) || { name, revenue: 0 };
      current.revenue += (item.price || 0) * (item.quantity || 0);
      map.set(name, current);
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
}
