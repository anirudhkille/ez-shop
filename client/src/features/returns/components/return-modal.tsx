import { useMemo, useRef, useState } from "react";

import { useNavigate } from "react-router";

import { type Resolver, useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { formatPrice } from "@/shared/lib/format-price";

import { useReturnPhotoDrafts } from "../hooks/use-return-photo-drafts";
import { useCreateReturn } from "../hooks/use-returns";
import { getReturnErrorMessage } from "../lib/return-errors";
import {
  buildReturnDefaults,
  buildReturnItems,
  buildReturnSchema,
  type ReturnFormValues,
} from "../lib/return-form";
import { estimateRefund } from "../lib/return-order";
import { RETURN_PHOTO_LIMIT } from "../lib/return-photos";
import type { TReturnableLine, TReturnableOrder } from "../types";
import { ReturnLine } from "./return-line";

function EstimatePanel({ total }: { total: number }) {
  return (
    <div className="bg-brand-surface-raised flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
      <div>
        <p className="font-display text-foreground text-sm font-bold uppercase">
          Estimated refund
        </p>
        <p className="font-body text-muted-foreground mt-0.5 text-xs">
          Final amount is confirmed by the server after review.
        </p>
      </div>
      <p className="font-display text-brand-orange text-2xl font-bold">
        {formatPrice(total)}
      </p>
    </div>
  );
}

function DialogError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className="border-destructive/30 bg-destructive/5 text-destructive font-body rounded-lg border px-3 py-2 text-xs"
    >
      {message}
    </p>
  );
}

function ReturnDialogHeader() {
  return (
    <DialogHeader>
      <DialogTitle className="font-display text-foreground text-xl tracking-wide">
        Return items
      </DialogTitle>
      <DialogDescription>
        Choose the items, quantities and condition. The refund shown is an
        estimate; we recalculate the final amount when the return is reviewed.
        Delivery charges aren&apos;t refundable.
      </DialogDescription>
    </DialogHeader>
  );
}

function ReturnDialogFooter({
  canSubmit,
  pending,
  onClose,
}: {
  canSubmit: boolean;
  pending: boolean;
  onClose: () => void;
}) {
  return (
    <DialogFooter className="border-brand-border gap-3 border-t pt-5">
      <Button
        variant="outline"
        className="rounded-xl"
        onClick={onClose}
        disabled={pending}
      >
        Cancel
      </Button>
      <Button type="submit" className="rounded-xl" disabled={!canSubmit}>
        {pending ? "Submitting…" : "Submit return"}
      </Button>
    </DialogFooter>
  );
}

function ReturnDialogTrigger() {
  return (
    <DialogTrigger asChild>
      <button
        type="button"
        className="border-brand-border text-muted-foreground hover:border-brand-orange/50 hover:text-brand-orange font-body inline-flex items-center rounded-full border px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors"
      >
        Return items
      </button>
    </DialogTrigger>
  );
}

export function ReturnModal({
  order,
  lines,
}: {
  order: TReturnableOrder;
  lines: TReturnableLine[];
}) {
  const navigate = useNavigate();
  const createReturn = useCreateReturn();
  const [open, setOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const {
    photos,
    photoError,
    uploading,
    hasPhotoError,
    handleFiles,
    removePhoto,
    removeLinePhotos,
  } = useReturnPhotoDrafts();

  const schema = useMemo(() => buildReturnSchema(lines), [lines]);

  const form = useForm<ReturnFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<ReturnFormValues>,
    mode: "onChange",
    defaultValues: buildReturnDefaults(lines),
  });

  const watchedItems = form.watch("items");

  const estimate = useMemo(
    () =>
      estimateRefund(
        lines,
        watchedItems
          .filter((item) => item.selected)
          .map((item) => ({
            orderLineId: item.orderLineId,
            quantity: item.quantity,
          })),
        order.subtotal ?? 0,
        order.discount ?? 0
      ),
    [lines, watchedItems, order.subtotal, order.discount]
  );

  const selectedCount = watchedItems.filter((item) => item.selected).length;
  const canSubmit =
    selectedCount > 0 &&
    form.formState.isValid &&
    !uploading &&
    !hasPhotoError &&
    !createReturn.isPending;

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError(null);

    try {
      const key = idempotencyKey.current ?? crypto.randomUUID();
      idempotencyKey.current = key;

      const result = await createReturn.mutateAsync({
        orderId: order._id,
        idempotencyKey: key,
        items: buildReturnItems(values.items, photos),
      });

      toast.success("Return request created");
      setOpen(false);
      navigate(`/account/returns/${result.data._id}`);
    } catch (error) {
      const message = getReturnErrorMessage(
        error,
        "Could not create your return. Please try again."
      );

      setSubmitError(message);
      toast.error(message);
    }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <ReturnDialogTrigger />

      <DialogContent className="border-brand-border bg-card max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <form onSubmit={onSubmit} className="space-y-4">
          <ReturnDialogHeader />

          <ul className="space-y-3">
            {lines.map((line, index) => (
              <ReturnLine
                key={line.orderLineId}
                line={line}
                index={index}
                control={form.control}
                estimate={estimate.lines[line.orderLineId] ?? 0}
                photos={photos.filter(
                  (photo) => photo.lineId === line.orderLineId
                )}
                canAddPhoto={photos.length < RETURN_PHOTO_LIMIT}
                disabled={createReturn.isPending}
                onFiles={(files) => handleFiles(line.orderLineId, files)}
                onRemovePhoto={removePhoto}
                onDeselect={() => removeLinePhotos(line.orderLineId)}
              />
            ))}
          </ul>

          <EstimatePanel total={estimate.total} />

          {photoError ? (
            <p role="alert" className="font-body text-destructive text-xs">
              {photoError}
            </p>
          ) : null}

          <DialogError message={submitError} />

          <ReturnDialogFooter
            canSubmit={canSubmit}
            pending={createReturn.isPending}
            onClose={() => setOpen(false)}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
