import { useLocation } from "react-router";

import { Head } from "@/shared/components/head";

type RouteMeta = {
  title: string;
  description: string;
  noIndex?: boolean;
};

const ROUTE_META: Record<string, RouteMeta> = {
  "/": {
    title: "EZ Shop | Everyday Apparel, Footwear & Accessories",
    description:
      "Shop everyday apparel, footwear, and accessories at EZ Shop. Discover new arrivals, best sellers, and exclusive offers with fast delivery.",
  },
  "/products": {
    title: "Shop All Products | EZ Shop",
    description:
      "Browse the full EZ Shop collection of clothing, footwear, and accessories. Filter by category, size, colour, and price.",
  },
  "/cart": {
    title: "Your Cart | EZ Shop",
    description: "Review the items in your EZ Shop cart before checkout.",
    noIndex: true,
  },
  "/checkout": {
    title: "Checkout | EZ Shop",
    description: "Complete your EZ Shop order securely.",
    noIndex: true,
  },
  "/account": {
    title: "Your Account | EZ Shop",
    description: "Manage your EZ Shop profile, orders, and saved items.",
    noIndex: true,
  },
  "/account/orders": {
    title: "Your Orders | EZ Shop",
    description: "View your EZ Shop order history and track deliveries.",
    noIndex: true,
  },
  "/account/returns": {
    title: "Your Returns | EZ Shop",
    description: "View and manage your EZ Shop return requests.",
    noIndex: true,
  },
  "/account/saved": {
    title: "Saved Items | EZ Shop",
    description: "Your saved EZ Shop products.",
    noIndex: true,
  },
  "/account/settings": {
    title: "Account Settings | EZ Shop",
    description: "Manage your EZ Shop account settings.",
    noIndex: true,
  },
  "/success": {
    title: "Order Confirmed | EZ Shop",
    description: "Your EZ Shop order has been confirmed.",
    noIndex: true,
  },
  "/failure": {
    title: "Payment Failed | EZ Shop",
    description: "Your EZ Shop payment could not be completed.",
    noIndex: true,
  },
  "/auth/callback": {
    title: "Signing In | EZ Shop",
    description: "Completing your EZ Shop sign-in.",
    noIndex: true,
  },
};

export function RouteHead() {
  const { pathname } = useLocation();
  const meta = ROUTE_META[pathname];

  return meta ? <Head {...meta} /> : null;
}
