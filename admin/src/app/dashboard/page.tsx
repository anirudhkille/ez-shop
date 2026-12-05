import React from "react";

import {
  IndianRupee,
  Package,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";

import { MAX_PAGE_SIZE } from "@/lib/pagination";
import { serverFetch } from "@/lib/server-api";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { DashboardCharts } from "@/features/dashboard/dashboard-charts";

import type {
  ApiResponse,
  IOrder,
  IPaginatedResponse,
  IProduct,
} from "@/types";

export const metadata = {
  title: "Dashboard | EZ Shop Admin",
};

const PAGE_SIZE = MAX_PAGE_SIZE;

type OrderStats = {
  totalOrders: number;
  totalRevenue: number;
  grossRevenue?: number;
  refundedRevenue?: number;
  netRevenue?: number;
  paidOrders: number;
  pendingOrders: number;
  failedOrders: number;
};

type DashboardData = {
  products: IPaginatedResponse<IProduct>;
  orders: IPaginatedResponse<IOrder>;
  users: IPaginatedResponse<{ _id: string }>;
  stats: ApiResponse<OrderStats>;
};

async function fetchDashboardData(): Promise<DashboardData> {
  const [productsRes, ordersRes, usersRes, statsRes] = await Promise.all([
    serverFetch(`/api/product?limit=${PAGE_SIZE}`, { cache: "no-store" }),
    serverFetch(`/api/order?limit=${PAGE_SIZE}`, { cache: "no-store" }),
    serverFetch(`/api/user?limit=${PAGE_SIZE}`, { cache: "no-store" }),
    serverFetch("/api/order/stats", { cache: "no-store" }),
  ]);

  return {
    products: await productsRes.json(),
    orders: await ordersRes.json(),
    users: await usersRes.json(),
    stats: await statsRes.json(),
  };
}

function pageTotal(page: {
  pagination?: { total?: number } | null;
  data?: unknown[] | null;
}): number | undefined {
  return page.pagination?.total ?? page.data?.length;
}

function firstNumber(...values: Array<number | undefined>) {
  return values.find((value) => typeof value === "number") ?? 0;
}

function buildStats({ products, orders, users, stats }: DashboardData) {
  const ordersList: IOrder[] = orders.data || [];
  const productsList: IProduct[] = products.data || [];

  // The stats endpoint reports net revenue and breaks it down. Fall back to
  // totalRevenue when an older server has not shipped the new fields yet.
  const grossRevenue = firstNumber(
    stats.data?.grossRevenue,
    stats.data?.totalRevenue
  );
  const refundedRevenue = firstNumber(stats.data?.refundedRevenue);
  const netRevenue = firstNumber(
    stats.data?.netRevenue,
    stats.data?.totalRevenue,
    grossRevenue - refundedRevenue
  );

  // Counts come from the server aggregates — the list endpoints cap `limit`
  // at 100, so summing a client-side page would under-report. Revenue is
  // aggregated over every paid order, not just the current page.
  return {
    totalProducts: firstNumber(pageTotal(products), productsList.length),
    totalOrders: firstNumber(stats.data?.totalOrders, pageTotal(orders)),
    totalUsers: firstNumber(pageTotal(users)),
    grossRevenue,
    refundedRevenue,
    netRevenue,
    orders: ordersList,
    products: productsList,
  };
}

async function getStats() {
  try {
    return buildStats(await fetchDashboardData());
  } catch (error) {
    console.error("Dashboard stats failed to load", error);

    return {
      totalProducts: 0,
      totalOrders: 0,
      totalUsers: 0,
      grossRevenue: 0,
      refundedRevenue: 0,
      netRevenue: 0,
      orders: [] as IOrder[],
      products: [] as IProduct[],
    };
  }
}

function formatRevenue(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export default async function DashboardPage() {
  const stats = await getStats();

  const cards = [
    {
      title: "Total Products",
      value: stats.totalProducts.toLocaleString("en-IN"),
      icon: Package,
    },
    {
      title: "Total Orders",
      value: stats.totalOrders.toLocaleString("en-IN"),
      icon: ShoppingCart,
    },
    {
      title: "Total Users",
      value: stats.totalUsers.toLocaleString("en-IN"),
      icon: Users,
    },
    {
      title: "Gross Revenue",
      value: formatRevenue(stats.grossRevenue),
      icon: IndianRupee,
    },
    {
      title: "Refunded",
      value: formatRevenue(stats.refundedRevenue),
      icon: RotateCcw,
    },
    {
      title: "Net Revenue",
      value: formatRevenue(stats.netRevenue),
      icon: TrendingUp,
      highlight: true,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl font-bold tracking-tight text-foreground uppercase">
          Dashboard
        </h2>
        <p className="mt-1 font-body text-sm text-muted-foreground">
          Store performance at a glance.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.title} className="border-border">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="font-body text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {card.title}
                </CardTitle>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-none bg-muted text-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
              </CardHeader>
              <CardContent>
                <div className="font-display text-3xl font-bold text-foreground">
                  {card.value}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <DashboardCharts
        orders={stats.orders}
        products={stats.products}
        totalProducts={stats.totalProducts}
      />
    </div>
  );
}
