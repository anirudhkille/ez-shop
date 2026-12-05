"use client";

import type { Control } from "react-hook-form";

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";

import { RestockItemPicker } from "@/features/returns/return-restock-fields";
import type { StatusFormValues } from "@/features/returns/return-status-schema";
import type { ReturnStatusAction } from "@/features/returns/return-utils";

import type { IReturnItem } from "@/types";

interface ReturnStatusFieldsProps {
  action: ReturnStatusAction;
  items: IReturnItem[];
  control: Control<StatusFormValues>;
  restock: Record<string, boolean>;
  onRestockChange: (orderLineId: string, restock: boolean) => void;
}

export function ReturnStatusFields({
  action,
  items,
  control,
  restock,
  onRestockChange,
}: ReturnStatusFieldsProps) {
  return (
    <>
      {action === "receive" ? (
        <RestockItemPicker
          items={items}
          value={restock}
          onChange={onRestockChange}
        />
      ) : null}

      {action === "reject" ? (
        <FormField
          control={control}
          name="rejectionReason"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rejection reason</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Tell the customer why this return cannot be accepted"
                  maxLength={500}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}

      <FormField
        control={control}
        name="adminNotes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Admin notes (optional)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Internal note. Customers never see this."
                maxLength={2000}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
