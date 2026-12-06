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
  getRefundDisabledReason,
  shippingReimbursementEligible,
} from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

interface ReturnRefundDialogProps {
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

function eligibleAmount(eligible: boolean, amount: number) {
  return eligible ? amount : 0;
}

export function ReturnRefundDialog({
  request,
  open,
  onOpenChange,
  onSuccess,
}: ReturnRefundDialogProps) {
  const [error, setError] = React.useState<string | null>(null);

  const order =
    request.order && typeof request.order !== "string" ? request.order : null;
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
  const shipping = eligibleAmount(eligible, rawShipping);
  const disabledReason = getRefundDisabledReason(request);
  const isProcessing = request.refund?.status === "processing";
  const retrying = request.refund?.status === "failed";
  const computedTotal =
    request.items.reduce((total, item) => total + item.refundAmount, 0) +
    shipping;

  const onSubmit = async (values: RefundFormValues) => {
    const payload: ReturnRefundPayload = {
      provider: isManual ? "manual" : "stripe",
    };

    if (eligible && shipping > 0) {
      payload.shippingReimbursement = shipping;
    }

    if (isManual) {
      payload.method = values.method ?? "manual";
      if (values.reference?.trim()) {
        payload.reference = values.reference.trim();
      }
      if (values.notes?.trim()) {
        payload.notes = values.notes.trim();
      }
    }

    const result = await refundReturn(request._id, payload);

    if (result.success) {
      toast.success(result.message || "Refund recorded");
      onOpenChange(false);
      onSuccess();
      return;
    }

    setError(describeReturnError(result.code, result.message));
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
