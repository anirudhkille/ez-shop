import { useState } from "react";
import type { ReactNode } from "react";

import { ChevronDown } from "lucide-react";

import { cn } from "@/shared/lib/utils";

export function FilterSection({
  title,
  isDrawer,
  initiallyOpen,
  children,
}: {
  title: string;
  isDrawer: boolean;
  initiallyOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);

  return (
    <div className="border-brand-border border-b">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "flex w-full items-center justify-between py-4",
          !isDrawer && "text-left"
        )}
      >
        <span className="font-display text-foreground text-sm font-bold tracking-widest uppercase">
          {title}
        </span>
        <ChevronDown
          size={14}
          className={cn(
            "text-muted-foreground transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      <div
        className={cn(
          "overflow-hidden transition-[max-height,opacity] duration-200",
          open
            ? isDrawer
              ? "max-h-80 pb-4 opacity-100"
              : "max-h-96 pb-4 opacity-100"
            : "max-h-0 opacity-0"
        )}
      >
        {children}
      </div>
    </div>
  );
}
