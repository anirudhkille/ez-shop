import { TriangleAlert } from "lucide-react";

import { LinkButton } from "@/components/ui/link";

export function InventoryErrorState({ message }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-none border border-border bg-card px-6 py-16 text-center">
      <TriangleAlert className="mb-1 size-7 text-destructive" aria-hidden />
      <h3 className="font-display text-xl font-semibold text-foreground">
        Inventory could not be loaded
      </h3>
      <p className="max-w-md font-body text-sm text-muted-foreground">
        {message ||
          "The inventory service did not respond. Try loading this page again."}
      </p>
      <LinkButton href="/dashboard/inventory" size="sm" className="mt-2">
        Retry
      </LinkButton>
    </div>
  );
}
