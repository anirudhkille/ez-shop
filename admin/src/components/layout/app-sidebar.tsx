"use client";

import * as React from "react";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  Activity,
  BadgeCheck,
  ChevronsUpDown,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  RotateCcw,
  ScrollText,
  ShoppingCart,
  Tags,
  TicketPercent,
  Users,
  Warehouse,
} from "lucide-react";

import { clientFetch, removeAuthToken } from "@/lib/client-api";

import useAuthStore from "@/store/auth-store";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

import Logo from "../shared/logo";

const navMain = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Operations",
    url: "/dashboard/operations",
    icon: Activity,
  },
  {
    title: "Products",
    url: "/dashboard/products",
    icon: Package,
  },
  {
    title: "Inventory",
    url: "/dashboard/inventory",
    icon: Warehouse,
  },
  {
    title: "Category",
    url: "/dashboard/category",
    icon: Tags,
  },
  {
    title: "Coupons",
    url: "/dashboard/coupon",
    icon: TicketPercent,
  },
  {
    title: "Newsletter",
    url: "/dashboard/newsletter",
    icon: Mail,
  },
  {
    title: "Orders",
    url: "/dashboard/orders",
    icon: ShoppingCart,
  },
  {
    title: "Returns",
    url: "/dashboard/returns",
    icon: RotateCcw,
  },
  {
    title: "Users",
    url: "/dashboard/users",
    icon: Users,
  },
  {
    title: "Audit",
    url: "/dashboard/audit",
    icon: ScrollText,
  },
];

// `/dashboard` is the index route, so it only matches exactly; the rest stay
// active on their nested detail routes (e.g. /dashboard/orders/<id>).
const isNavActive = (pathname: string, url: string) =>
  url === "/dashboard" ? pathname === url : pathname.startsWith(url);

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const router = useRouter();
  const pathname = usePathname();
  const { isMobile } = useSidebar();
  const { name, email, logout } = useAuthStore();
  const [open, setOpen] = React.useState(false);
  const [counts, setCounts] = React.useState({ returns: 0, inventory: 0 });

  React.useEffect(() => {
    let cancelled = false;

    async function loadCounts() {
      try {
        const [returnsRes, inventoryRes] = await Promise.all([
          clientFetch("/api/returns?status=requested&limit=1"),
          clientFetch("/api/admin/inventory/overview"),
        ]);

        if (cancelled) return;

        let returnsCount = 0;
        if (returnsRes.ok) {
          const body = (await returnsRes.json()) as {
            pagination?: { total?: number };
            total?: number;
          };
          returnsCount = body.pagination?.total ?? body.total ?? 0;
        }

        let inventoryCount = 0;
        if (inventoryRes.ok) {
          const body = (await inventoryRes.json()) as {
            data?: { lowStockCount?: number; outOfStockCount?: number };
            lowStockCount?: number;
            outOfStockCount?: number;
          };
          const data = body.data ?? body;
          inventoryCount =
            (data.lowStockCount ?? 0) + (data.outOfStockCount ?? 0);
        }

        setCounts({ returns: returnsCount, inventory: inventoryCount });
      } catch {
        // Sidebar badges are best-effort; ignore fetch failures.
      }
    }

    void loadCounts();

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleLogout = () => {
    setOpen(false);
    removeAuthToken();
    logout();
    router.push("/");
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <div className="flex items-center justify-center">
          <div className="flex gap-2.5 py-2 text-sidebar-foreground">
            <Logo size={32} className="rounded-none" />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-display font-bold tracking-wide">
                EZ SHOP
              </span>
              <span className="truncate text-xs text-muted-foreground">
                admin dashboard
              </span>
            </div>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Overview</SidebarGroupLabel>
          <SidebarMenu>
            {navMain.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  isActive={isNavActive(pathname, item.url)}
                  tooltip={item.title}
                >
                  <Link href={item.url} className="flex w-full items-center gap-2">
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                    {item.title === "Returns" && counts.returns > 0 ? (
                      <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-destructive-foreground">
                        {counts.returns > 99 ? "99+" : counts.returns}
                      </span>
                    ) : null}
                    {item.title === "Inventory" && counts.inventory > 0 ? (
                      <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-warning px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {counts.inventory > 99 ? "99+" : counts.inventory}
                      </span>
                    ) : null}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu open={open} onOpenChange={setOpen}>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8 rounded-full">
                    <AvatarImage alt={name || ""} />
                    <AvatarFallback className="rounded-full uppercase">
                      {name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{name}</span>
                    <span className="truncate text-xs">{email}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56 rounded-none"
                side={isMobile ? "bottom" : "right"}
                align="end"
                sideOffset={4}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-full">
                      <AvatarImage alt={name || ""} />
                      <AvatarFallback className="rounded-full uppercase">
                        {name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">{name}</span>
                      <span className="truncate text-xs">{email}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onSelect={() => {
                      router.push("/dashboard/profile");
                    }}
                  >
                    <BadgeCheck />
                    Account
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleLogout}>
                  <LogOut />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
