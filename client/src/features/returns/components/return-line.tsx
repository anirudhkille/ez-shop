import { type Control, Controller, useWatch } from "react-hook-form";

import { Minus, Plus } from "lucide-react";

import { FormSelect } from "@/shared/components/ui/form";
import { Image } from "@/shared/components/ui/img";
import { formatPrice } from "@/shared/lib/format-price";

import { returnFieldName, type ReturnFormValues } from "../lib/return-form";
import type { TReturnPhotoDraft } from "../lib/return-photos";
import {
  RETURN_CONDITION_OPTIONS,
  RETURN_REASON_OPTIONS,
  type TReturnableLine,
} from "../types";
import { ReturnPhotoUpload } from "./return-photo-upload";

function QuantityStepper({
  value,
  max,
  onChange,
  disabled,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="border-brand-border m-0 inline-flex items-center gap-2 rounded-full border px-1 py-1">
      <legend className="sr-only">Return quantity</legend>
      <button
        type="button"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={disabled || value <= 1}
        aria-label="Decrease quantity"
        className="text-foreground hover:bg-brand-surface-raised flex size-6 items-center justify-center rounded-full transition-colors disabled:opacity-40"
      >
        <Minus size={12} aria-hidden />
      </button>
      <span
        className="font-body text-foreground min-w-5 text-center text-sm font-semibold"
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
        className="text-foreground hover:bg-brand-surface-raised flex size-6 items-center justify-center rounded-full transition-colors disabled:opacity-40"
      >
        <Plus size={12} aria-hidden />
      </button>
      <span className="font-body text-muted-foreground pr-2 text-[11px]">
        of {max}
      </span>
    </fieldset>
  );
}

type ReturnLineFieldsProps = {
  line: TReturnableLine;
  index: number;
  control: Control<ReturnFormValues>;
  estimate: number;
  photos: TReturnPhotoDraft[];
  canAddPhoto: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
  onRemovePhoto: (id: string) => void;
};

function ReturnLineFields({
  line,
  index,
  control,
  estimate,
  photos,
  canAddPhoto,
  disabled,
  onFiles,
  onRemovePhoto,
}: ReturnLineFieldsProps) {
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <span className="font-body text-foreground mb-1.5 block text-sm font-medium">
            Quantity
          </span>
          <Controller
            control={control}
            name={returnFieldName(index, "quantity")}
            render={({ field, fieldState }) => (
              <div>
                <QuantityStepper
                  value={Number(field.value)}
                  max={line.remainingQuantity}
                  onChange={field.onChange}
                  disabled={disabled}
                />
                {fieldState.invalid ? (
                  <p
                    role="alert"
                    className="font-body text-destructive mt-1 text-xs"
                  >
                    {fieldState.error?.message}
                  </p>
                ) : null}
              </div>
            )}
          />
        </div>

        <FormSelect
          name={returnFieldName(index, "condition")}
          label="Condition"
          control={control}
          options={RETURN_CONDITION_OPTIONS}
          disabled={disabled}
          className="min-w-40"
        />

        <FormSelect
          name={returnFieldName(index, "reason")}
          label="Reason"
          control={control}
          options={RETURN_REASON_OPTIONS}
          disabled={disabled}
          className="min-w-44"
        />
      </div>

      <p className="font-body text-muted-foreground text-xs">
        Estimated refund{" "}
        <span className="text-foreground font-semibold">
          {formatPrice(estimate)}
        </span>
      </p>

      <ReturnPhotoUpload
        photos={photos}
        canAdd={canAddPhoto}
        disabled={disabled}
        onFiles={onFiles}
        onRemove={onRemovePhoto}
      />
    </div>
  );
}

type ReturnLineProps = ReturnLineFieldsProps & {
  onDeselect: () => void;
};

export function ReturnLine(props: ReturnLineProps) {
  const { onDeselect, ...rest } = props;
  const { line, index, control, disabled } = rest;
  const selected = Boolean(
    useWatch({ control, name: returnFieldName(index, "selected") })
  );

  return (
    <li className="border-brand-border rounded-xl border p-4">
      <div className="flex gap-3">
        <div className="bg-brand-surface-raised flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg">
          {line.productImage ? (
            <Image
              src={line.productImage}
              alt={line.productName}
              className="object-contain"
            />
          ) : (
            <span className="font-display text-muted-foreground text-xs">
              No image
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-body text-foreground truncate text-sm font-semibold">
            {line.productName}
          </p>
          <p className="font-body text-muted-foreground mt-0.5 text-xs">
            {[line.size, `Qty ${line.orderedQuantity}`]
              .filter(Boolean)
              .join(" · ")}{" "}
            · {formatPrice(line.unitPrice)} each
          </p>
          <p className="font-body text-muted-foreground mt-1 text-[11px]">
            {line.remainingQuantity > 0
              ? `${line.remainingQuantity} available to return`
              : "Already fully returned"}
          </p>
        </div>

        <Controller
          control={control}
          name={returnFieldName(index, "selected")}
          render={({ field }) => (
            <label className="font-body text-foreground flex h-fit cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={Boolean(field.value)}
                onChange={(event) => {
                  field.onChange(event.target.checked);
                  if (!event.target.checked) onDeselect();
                }}
                disabled={disabled || line.remainingQuantity < 1}
                className="accent-brand-orange size-4"
              />
              Return
            </label>
          )}
        />
      </div>

      {selected ? <ReturnLineFields {...rest} /> : null}
    </li>
  );
}
