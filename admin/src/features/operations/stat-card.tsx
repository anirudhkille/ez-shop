import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  hint: string;
  icon: LucideIcon;
}

export function StatCard({ label, value, hint, icon: Icon }: StatCardProps) {
  return (
    <div className="rounded-none border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-body text-xs font-medium tracking-wider text-muted-foreground uppercase">
            {label}
          </p>
          <p className="mt-3 font-display text-4xl leading-none font-semibold text-foreground tabular-nums">
            {typeof value === "number" ? value.toLocaleString("en-IN") : value}
          </p>
        </div>
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-none bg-muted text-foreground"
          aria-hidden
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-3 font-body text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
