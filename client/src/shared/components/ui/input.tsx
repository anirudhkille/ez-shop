import * as React from "react";

import { cn } from "@/shared/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "bg-background border-brand-border font-body text-foreground placeholder:text-muted-foreground focus:border-brand-orange aria-invalid:border-destructive aria-invalid:ring-destructive/20 focus-visible:ring-brand-orange/40 w-full rounded-full border px-4 py-4 text-sm transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-0",
        className
      )}
      {...props}
    />
  );
}

export { Input };
