import { cn } from "@/lib/utils";

import { Badge } from "@/components/ui/badge";

import type { InventoryStatus } from "./inventory-types";
import {
  INVENTORY_STATUS_CLASSES,
  INVENTORY_STATUS_LABELS,
} from "./inventory-utils";

export function InventoryStatusPill({
  status,
  className,
}: {
  status: InventoryStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("font-body", INVENTORY_STATUS_CLASSES[status], className)}
    >
      {INVENTORY_STATUS_LABELS[status]}
    </Badge>
  );
}
