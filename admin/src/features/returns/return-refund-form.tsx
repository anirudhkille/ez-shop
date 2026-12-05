"use client";

import type { Control } from "react-hook-form";

import {
  ManualRefundFields,
  ShippingReimbursementField,
} from "@/features/returns/return-refund-fields";
import type { RefundFormValues } from "@/features/returns/return-refund-schema";

export function RefundNotices({
  disabledReason,
  retrying,
}: {
  disabledReason: string | null;
  retrying: boolean;
}) {
  return (
    <>
      {disabledReason ? (
        <p
          className="rounded-none border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {disabledReason}
        </p>
      ) : null}

      {retrying ? (
        <p className="rounded-none border border-border bg-muted p-3 text-sm text-muted-foreground">
          The previous refund attempt failed. Fix the issue and retry; the next
          attempt uses a new idempotency key.
        </p>
      ) : null}
    </>
  );
}

export function RefundFormFields({
  eligible,
  isManual,
  control,
  maxShipping,
}: {
  eligible: boolean;
  isManual: boolean;
  control: Control<RefundFormValues>;
  maxShipping: number;
}) {
  const shippingField = eligible ? (
    <ShippingReimbursementField control={control} maxShipping={maxShipping} />
  ) : null;

  if (!isManual) {
    return (
      <>
        {shippingField}
        <div className="rounded-none border border-border bg-muted p-3 text-sm">
          <p className="font-medium">Refund via Stripe</p>
          <p className="mt-1 text-muted-foreground">
            The refund goes back to the original card. Card refunds usually
            appear within 5–10 business days.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      {shippingField}
      <ManualRefundFields control={control} />
    </>
  );
}

export function refundSubmitLabel(
  isSubmitting: boolean,
  retrying: boolean,
  total: number
) {
  if (isSubmitting) return "Processing…";
  if (retrying) return "Retry refund";
  if (total > 0) return "Confirm refund";
  return "Record zero refund";
}
