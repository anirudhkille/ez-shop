"use client";

import * as React from "react";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  AXIS_TICK,
  formatINR,
  GRID_STROKE,
  groupByDate,
  TOOLTIP_STYLE,
  type TopProduct,
  topProducts,
  type TrendPoint,
} from "@/features/dashboard/dashboard-chart-utils";

import type { IOrder, IProduct } from "@/types";

function RevenueTrendCard({ data }: { data: TrendPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Revenue Trend</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart
            data={data}
            margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
          >
            <defs>
              <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="hsl(var(--primary))"
                  stopOpacity={0.3}
                />
                <stop
                  offset="95%"
                  stopColor="hsl(var(--primary))"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              {...GRID_STROKE}
            />
            <XAxis
              dataKey="label"
              tick={{ ...AXIS_TICK, fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(value) => `₹${value}`}
              tick={{ ...AXIS_TICK, fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip
              formatter={(value) => [formatINR(Number(value) || 0), "Revenue"]}
              labelClassName="font-medium"
              contentStyle={TOOLTIP_STYLE}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="hsl(var(--primary))"
              fillOpacity={1}
              fill="url(#revenueGradient)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function OrdersTrendCard({ data }: { data: TrendPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Orders Trend</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={data}
            margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
          >
            <CartesianGrid
              {...GRID_STROKE}
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip
              formatter={(value) => [value, "Orders"]}
              labelClassName="font-medium"
              contentStyle={TOOLTIP_STYLE}
            />
            <Bar
              dataKey="orders"
              fill="hsl(var(--primary))"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function TopProductsCard({ top }: { top: TopProduct[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Top Products</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={top}
            layout="vertical"
            margin={{ left: 24, right: 16, top: 8, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              horizontal={false}
              {...GRID_STROKE}
            />
            <XAxis type="number" hide />
            <YAxis
              dataKey="name"
              type="category"
              tick={{ ...AXIS_TICK, fontSize: 11 }}
              width={100}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [formatINR(Number(value) || 0), "Revenue"]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Bar
              dataKey="revenue"
              fill="hsl(var(--primary))"
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function CatalogOverviewCard({ totalProducts }: { totalProducts: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Catalog Overview</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col justify-center">
        <div className="text-3xl font-bold">{totalProducts}</div>
        <p className="text-sm text-muted-foreground">Total active products</p>
      </CardContent>
    </Card>
  );
}

export function DashboardCharts({
  orders,
  totalProducts = 0,
}: {
  orders: IOrder[];
  products: IProduct[];
  totalProducts?: number;
}) {
  const data = React.useMemo(() => groupByDate(orders), [orders]);
  const top = React.useMemo(() => topProducts(orders), [orders]);

  if (data.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          No order data available for charts.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <RevenueTrendCard data={data} />
      <OrdersTrendCard data={data} />
      <TopProductsCard top={top} />
      <CatalogOverviewCard totalProducts={totalProducts} />
    </div>
  );
}
