"use client";

import { Checkbox } from "@/components/ui/checkbox";

import { RETURN_CONDITION_LABELS } from "@/features/returns/return-utils";

import type { IReturnItem } from "@/types";

function itemName(item: IReturnItem) {
  if (item.productName) return item.productName;
  if (item.product && typeof item.product === "object") {
    return item.product.name || "Product";
  }

  return "Product";
}

interface RestockItemPickerProps {
  items: IReturnItem[];
  value: Record<string, boolean>;
  onChange: (orderLineId: string, restock: boolean) => void;
}

export function RestockItemPicker({
  items,
  value,
  onChange,
}: RestockItemPickerProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Restock items</p>
      <div className="space-y-2">
        {items.map((item) => {
          const risky =
            item.condition === "damaged" || item.condition === "defective";
          const checkboxId = `restock-${item.orderLineId}`;

          return (
            <div
              key={item.orderLineId}
              className="rounded-none border border-border p-3"
            >
              <div className="flex items-start gap-3">
                <Checkbox
                  id={checkboxId}
                  checked={value[item.orderLineId] ?? true}
                  onCheckedChange={(checked) =>
                    onChange(item.orderLineId, Boolean(checked))
                  }
                  className="mt-0.5"
                />
                <label
                  htmlFor={checkboxId}
                  className="flex-1 cursor-pointer text-sm"
                >
                  <span className="font-medium">{itemName(item)}</span>
                  <span className="ml-2 text-muted-foreground">
                    × {item.quantity}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Condition: {RETURN_CONDITION_LABELS[item.condition]}
                  </span>
                  {risky ? (
                    <span className="mt-1 block text-xs text-destructive">
                      Damaged or defective items are not restocked by default.
                      Check only if the item is sellable.
                    </span>
                  ) : null}
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
