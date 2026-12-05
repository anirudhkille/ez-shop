"use client";

import type { Control } from "react-hook-form";

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { refundMethods } from "@/features/returns/return-refund-schema";
import type { RefundFormValues } from "@/features/returns/return-refund-schema";
import { RefundStatusPill } from "@/features/returns/return-status-pill";
import {
  formatCurrency,
  REFUND_METHOD_LABELS,
} from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

export function RefundTotals({
  request,
  shipping,
}: {
  request: IReturnRequest;
  shipping: number;
}) {
  const itemRefundTotal = request.items.reduce(
    (total, item) => total + item.refundAmount,
    0
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span>Item refunds</span>
        <span>{formatCurrency(itemRefundTotal)}</span>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span>Shipping reimbursement</span>
        <span>{formatCurrency(shipping)}</span>
      </div>
      <div className="flex items-center justify-between border-t border-border pt-2 text-base font-semibold">
        <span>Total refund</span>
        <span>{formatCurrency(itemRefundTotal + shipping)}</span>
      </div>
      {request.refund ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Last attempt</span>
          <RefundStatusPill status={request.refund.status} />
          {request.refund.attempt > 0 ? (
            <span>#{request.refund.attempt}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function ShippingReimbursementField({
  control,
  maxShipping,
}: {
  control: Control<RefundFormValues>;
  maxShipping: number;
}) {
  return (
    <FormField
      control={control}
      name="shippingReimbursement"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Shipping reimbursement</FormLabel>
          <FormControl>
            <Input
              type="number"
              min={0}
              max={maxShipping}
              step="0.01"
              placeholder="0.00"
              {...field}
            />
          </FormControl>
          <FormDescription>
            Only for defective or wrong items, capped at the order delivery
            charge of {formatCurrency(maxShipping)}.
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function ManualRefundFields({
  control,
}: {
  control: Control<RefundFormValues>;
}) {
  return (
    <>
      <FormField
        control={control}
        name="method"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Refund method</FormLabel>
            <Select
              onValueChange={field.onChange}
              value={field.value ?? "cash"}
            >
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Select a method" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {refundMethods.map((method) => (
                  <SelectItem key={method} value={method}>
                    {REFUND_METHOD_LABELS[method]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="reference"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Reference</FormLabel>
            <FormControl>
              <Input
                placeholder="UTR, receipt number or internal reference"
                {...field}
              />
            </FormControl>
            <FormDescription>
              Required for bank transfer and UPI refunds.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes (optional)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="How the refund was paid"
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
