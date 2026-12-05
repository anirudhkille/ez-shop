import { lazy, Suspense } from "react";

import { Outlet } from "react-router";

import { Footer } from "./footer";
import { Header } from "./header";
import { RouteHead } from "./route-head";

const ShoppingAssistant = lazy(async () => {
  const { ShoppingAssistant: Assistant } = await import("@/features/assistant");

  return { default: Assistant };
});

export function Layout() {
  return (
    <>
      <a
        href="#main-content"
        className="focus:bg-brand-orange focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[110] focus:rounded-full focus:px-5 focus:py-3 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <RouteHead />
      <Header />
      <main id="main-content" className="min-h-dvh">
        <Outlet />
      </main>
      <Footer />
      <Suspense fallback={null}>
        <ShoppingAssistant />
      </Suspense>
    </>
  );
}
