"use client";

import { useRouter } from "next/navigation";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

export function RetryButton({ label = "Try again" }: { label?: string }) {
  const router = useRouter();

  return (
    <Button
      type="button"
      size="sm"
      onClick={() => router.refresh()}
      aria-label={label}
    >
      <RefreshCw aria-hidden />
      {label}
    </Button>
  );
}
