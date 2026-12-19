import { TriangleExclamationPoint } from "lucide-react";

import { RetryButton } from "@/features/operations/retry-button";

export function OperationsErrorState({ message }: { message?: string }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-none border border-border bg-card px-6 py-12 text-center"
    >
      <TriangleExclamationPoint
        className="size-8 text-destructive"
        aria-hidden
      />
      <div>
        <h3 className="font-display text-lg font-semibold text-foreground">
          Could not load operations
        </h3>
        <p className="mt-1 max-w-md font-body text-sm text-muted-foreground">
          {message || "The operations request failed. Try again in a moment."}
        </p>
      </div>
      <RetryButton />
    </div>
  );
}
