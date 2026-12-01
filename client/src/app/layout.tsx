import { Outlet } from "react-router";

import { ShoppingAssistant } from "@/features/assistant";

import { Footer } from "./footer";
import { Header } from "./header";

export function Layout() {
  return (
    <>
      <Header />
      <main className="min-h-dvh">
        <Outlet />
      </main>
      <Footer />
      <ShoppingAssistant />
    </>
  );
}
