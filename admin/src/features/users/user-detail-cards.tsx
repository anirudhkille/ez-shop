"use client";

import Image from "next/image";

import {
  Heart,
  IndianRupee,
  MapPin,
  Package,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";

import { formatDate } from "@/lib/format-date";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { IUserAdminDetail } from "@/types";

import { formatPrice } from "./user-detail-utils";

type Detail = IUserAdminDetail;

export function UserStatsCards({ stats }: { stats: Detail["stats"] }) {
  const cards = [
    { title: "Total Orders", value: stats.orderCount, icon: ShoppingCart },
    {
      title: "Lifetime Value",
      value: formatPrice(stats.totalSpent),
      icon: IndianRupee,
    },
    {
      title: "Avg. Order",
      value: formatPrice(stats.averageOrderValue),
      icon: TrendingUp,
    },
    { title: "Wishlist", value: stats.wishlistCount, icon: Heart },
    { title: "Addresses", value: stats.addressCount, icon: MapPin },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
            <card.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{card.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function UserProfileCard({
  user,
  stats,
}: {
  user: Detail["user"];
  stats: Detail["stats"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>
          Last order {formatDate(stats.lastOrderAt)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex items-center gap-4">
          {user.avatar ? (
            <Image
              height={80}
              width={80}
              src={user.avatar}
              alt={user.name || "User"}
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <span className="text-2xl font-medium text-muted-foreground">
                {(user.name || user.email)?.[0]?.toUpperCase()}
              </span>
            </div>
          )}
          <div>
            <h3 className="text-xl font-semibold">{user.name || "Unnamed"}</h3>
            <p className="text-muted-foreground">{user.email}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Phone" value={user.phone} />
          <Field label="Role" value={user.role} capitalize />
          <Field
            label="Email Verified"
            value={user.isEmailVerified ? "Yes" : "No"}
          />
          <Field label="Items Bought" value={String(stats.itemCount)} />
          <Field label="Joined" value={formatDate(user.createdAt)} />
          <Field label="Last Updated" value={formatDate(user.updatedAt)} />
        </div>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  capitalize,
}: {
  label: string;
  value?: string;
  capitalize?: boolean;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      <p className={capitalize ? "capitalize" : undefined}>{value || "—"}</p>
    </div>
  );
}

export function RecentOrdersCard({
  orders,
  orderCount,
}: {
  orders: Detail["orders"];
  orderCount: number;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-4 w-4" />
          Recent Orders
        </CardTitle>
        <CardDescription>
          {orderCount === 0
            ? "This customer has not placed any orders."
            : `Showing the ${orders.length} most recent of ${orderCount}.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <div className="rounded-none border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order._id}>
                    <TableCell className="font-mono text-xs break-all">
                      {order._id}
                    </TableCell>
                    <TableCell>{formatDate(order.createdAt)}</TableCell>
                    <TableCell>
                      {order.products?.reduce(
                        (sum, item) => sum + (item.quantity ?? 0),
                        0
                      ) ?? 0}
                    </TableCell>
                    <TableCell className="capitalize">
                      {order.paymentType}
                    </TableCell>
                    <TableCell className="capitalize">
                      {order.orderStatus}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatPrice(order.totalAmount)}
                      {order.discount ? (
                        <span className="block text-xs font-normal text-green-600">
                          saved {formatPrice(order.discount)}
                        </span>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
