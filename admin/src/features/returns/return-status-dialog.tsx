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

import { updateReturnStatus } from "@/features/returns/api";
import type { ReturnStatusPayload } from "@/features/returns/api";
import { ReturnStatusFields } from "@/features/returns/return-status-fields";
import {
  buildStatusPayload,
  statusSchema,
} from "@/features/returns/return-status-schema";
import type { StatusFormValues } from "@/features/returns/return-status-schema";
import type { ReturnStatusAction } from "@/features/returns/return-utils";
import { describeReturnError } from "@/features/returns/return-utils";

import type { IReturnRequest } from "@/types";

type ActionConfig = {
  status: ReturnStatusPayload["status"];
  title: string;
  description: string;
  confirmLabel: string;
  successMessage: string;
  destructive?: boolean;
}

const ACTION_CONFIG: Record<ReturnStatusAction, ActionConfig> = {
  approve: {
    status: "approved",
    title: "Approve return",
    description:
      "Approve the return so the customer can send the items back. Stock does not change yet.",
    confirmLabel: "Approve return",
    successMessage: "Return approved",
  },
  reject: {
    status: "rejected",
    title: "Reject return",
    description:
      "Reject the return and tell the customer why. Rejected quantities become returnable again.",
    confirmLabel: "Reject return",
    successMessage: "Return rejected",
    destructive: true,
  },
  receive: {
    status: "received",
    title: "Receive return",
    description:
      "Mark the items as received and choose which ones to restock. Restock happens once.",
    confirmLabel: "Receive return",
    successMessage: "Return received",
  },
  cancel: {
    status: "cancelled",
    title: "Cancel return",
    description:
      "Cancel this return. This is only allowed before the items are received.",
    confirmLabel: "Cancel return",
    successMessage: "Return cancelled",
    destructive: true,
  },
};

type ReturnStatusDialogProps = {
  request: IReturnRequest;
  action: ReturnStatusAction | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function ReturnStatusDialog({
  request,
  action,
  onOpenChange,
  onSuccess,
}: ReturnStatusDialogProps) {
  const [error, setError] = React.useState<string | null>(null);
  const [restock, setRestock] = React.useState<Record<string, boolean>>({});

  const form = useForm<StatusFormValues>({
    resolver: zodResolver(statusSchema),
    defaultValues: { adminNotes: "", rejectionReason: "" },
  });

  const config = action ? ACTION_CONFIG[action] : null;

  React.useEffect(() => {
    if (!action) return;

    form.reset({ adminNotes: "", rejectionReason: "" });
    setError(null);
  }, [action, form]);

  React.useEffect(() => {
    if (action !== "receive") return;

    const next: Record<string, boolean> = {};
    for (const item of request.items) {
      next[item.orderLineId] =
        item.condition !== "damaged" && item.condition !== "defective";
    }
    setRestock(next);
  }, [action, request.items]);

  const onSubmit = async (values: StatusFormValues) => {
    if (!action || !config) return;

    if (action === "reject" && !values.rejectionReason?.trim()) {
      form.setError("rejectionReason", {
        type: "manual",
        message: "Rejection reason is required",
      });
      return;
    }

    const payload = buildStatusPayload({
      action,
      status: config.status,
      values,
      items: request.items,
      restock,
    });
    try {
      const result = await updateReturnStatus(request._id, payload);

      if (result.success) {
        toast.success(result.message || config.successMessage);
        onOpenChange(false);
        onSuccess();
        return;
      }

      setError(describeReturnError(result.code, result.message));
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  };

  if (!action || !config) return null;

  return (
    <Dialog open={Boolean(action)} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{config.title}</DialogTitle>
          <DialogDescription>{config.description}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <ReturnStatusFields
              action={action}
              items={request.items}
              control={form.control}
              restock={restock}
              onRestockChange={(orderLineId, checked) =>
                setRestock((current) => ({
                  ...current,
                  [orderLineId]: checked,
                }))
              }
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
                variant={config.destructive ? "destructive" : "default"}
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? "Saving…" : config.confirmLabel}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
