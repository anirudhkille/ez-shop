"use client";

import * as React from "react";

import { useForm } from "react-hook-form";

import { toast } from "sonner";

import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";

import type { ReturnRefundPayload } from "@/features/returns/api";
import { refundReturn } from "@/features/returns/api";
import { RefundTotals } from "@/features/returns/return-refund-fields";
import {
  RefundFormFields,
  RefundNotices,
  refundSubmitLabel,
} from "@/features/returns/return-refund-form";
import { buildRefundSchema } from "@/features/returns/return-refund-schema";
import type { RefundFormValues } from "@/features/returns/return-refund-schema";
import {
  describeReturnError,
  getOrder,
  getRefundDisabledReason,
  shippingReimbursementEligible,
} from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

type ReturnRefundDialogProps = {
  request: IReturnRequest;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

function defaultValues(request: IReturnRequest): RefundFormValues {
  return {
    shippingReimbursement: request.shippingReimbursement
      ? String(request.shippingReimbursement)
      : "",
    method: "cash",
    reference: "",
    notes: "",
  };
}

function buildRefundPayload(
  values: RefundFormValues,
  isManual: boolean,
  eligible: boolean,
  shipping: number
): ReturnRefundPayload {
  const payload: ReturnRefundPayload = {
    provider: isManual ? "manual" : "stripe",
  };

  if (eligible && shipping > 0) {
    payload.shippingReimbursement = shipping;
  }

  if (!isManual) return payload;

  payload.method = values.method ?? "manual";
  const reference = values.reference?.trim();
  if (reference) payload.reference = reference;
  const notes = values.notes?.trim();
  if (notes) payload.notes = notes;

  return payload;
}

export function ReturnRefundDialog({
  request,
  open,
  onOpenChange,
  onSuccess,
}: ReturnRefundDialogProps) {
  const [error, setError] = React.useState<string | null>(null);

  const order = getOrder(request.order);
  const isManual = order?.paymentType !== "card";
  const eligible = shippingReimbursementEligible(request.items);
  const maxShipping = order?.deliveryCharge ?? 0;

  const schema = React.useMemo(
    () => buildRefundSchema(maxShipping, isManual),
    [maxShipping, isManual]
  );

  const form = useForm<RefundFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(request),
  });

  React.useEffect(() => {
    if (!open) return;

    form.reset(defaultValues(request));
    setError(null);
  }, [open, request, form]);

  const rawShipping = Number(form.watch("shippingReimbursement")) || 0;
  const shipping = eligible ? rawShipping : 0;
  const disabledReason = getRefundDisabledReason(request);
  const isProcessing = request.refund?.status === "processing";
  const retrying = request.refund?.status === "failed";
  const computedTotal =
    request.items.reduce((total, item) => total + item.refundAmount, 0) +
    shipping;

  const onSubmit = async (values: RefundFormValues) => {
    const payload = buildRefundPayload(values, isManual, eligible, shipping);

    try {
      const result = await refundReturn(request._id, payload);

      if (result.success) {
        toast.success(result.message || "Refund recorded");
        onOpenChange(false);
        onSuccess();
        return;
      }

      setError(describeReturnError(result.code, result.message));
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Refund return</DialogTitle>
          <DialogDescription>
            The server computes the item refunds from the order. Review the
            totals, then record the refund.
          </DialogDescription>
        </DialogHeader>

        <RefundTotals request={request} shipping={shipping} />
        <RefundNotices disabledReason={disabledReason} retrying={retrying} />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <RefundFormFields
              eligible={eligible}
              isManual={isManual}
              control={form.control}
              maxShipping={maxShipping}
            />

            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={form.formState.isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  form.formState.isSubmitting ||
                  isProcessing ||
                  Boolean(disabledReason)
                }
              >
                {refundSubmitLabel(
                  form.formState.isSubmitting,
                  retrying,
                  computedTotal
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
