import { z } from "zod";

import type { ICoupon } from "@/types";

// Numeric inputs stay strings in the form so the resolver's input and output
// types line up. Parsing happens on submit; ranges are checked here.
const optionalNumber = z
  .string()
  .optional()
  .refine(
    (value) =>
      value === undefined ||
      value === "" ||
      (Number.isFinite(Number(value)) && Number(value) > 0),
    { message: "Must be a number greater than 0" }
  );

export const formSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, { message: "Code must be at least 2 characters" })
      .max(32, { message: "Code must be at most 32 characters" })
      .regex(/^[A-Za-z0-9_-]+$/, {
        message: "Only letters, numbers, - and _ are allowed",
      }),
    type: z.enum(["percentage", "fixed"]),
    value: z
      .string()
      .min(1, { message: "Value is required" })
      .refine((raw) => Number.isFinite(Number(raw)) && Number(raw) > 0, {
        message: "Must be a number greater than 0",
      }),
    description: z.string().optional(),
    minOrderValue: optionalNumber,
    maxDiscountAmount: optionalNumber,
    maxUses: optionalNumber,
    maxUsesPerUser: optionalNumber,
    expiresAt: z.string().optional(),
    active: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.type === "percentage" && Number(values.value) > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Percentage cannot exceed 100",
      });
    }

    if (values.type === "fixed" && values.maxUsesPerUser) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxUsesPerUser"],
        message: "Per-user limit only applies to percentage coupons",
      });
    }
  });

export type FormValues = z.infer<typeof formSchema>;

const toDateInput = (value?: string) => (value ? value.slice(0, 10) : "");

const toNumber = (value?: string) =>
  value === undefined || value === "" ? undefined : Number(value);

const numberToString = (value?: number | null) =>
  value === null || value === undefined ? "" : String(value);

export function getCouponDefaults(data?: ICoupon | null): FormValues {
  const coupon = (data ?? {}) as Partial<ICoupon>;

  return {
    code: coupon.code ?? "",
    type: coupon.type ?? "percentage",
    value: coupon.value === undefined ? "" : String(coupon.value),
    description: coupon.description ?? "",
    minOrderValue: numberToString(coupon.minOrderValue),
    maxDiscountAmount: numberToString(coupon.maxDiscountAmount),
    maxUses: numberToString(coupon.maxUses),
    maxUsesPerUser: numberToString(coupon.maxUsesPerUser),
    expiresAt: toDateInput(coupon.expiresAt),
    active: coupon.active ?? true,
  };
}

function addNumber(
  payload: Record<string, unknown>,
  key: string,
  raw?: string
) {
  const value = toNumber(raw);
  if (value !== undefined) payload[key] = value;
}

export function buildCouponPayload(values: FormValues, isEdit: boolean) {
  const payload: Record<string, unknown> = {
    type: values.type,
    value: Number(values.value),
    active: values.active,
  };

  if (values.description) payload.description = values.description;

  addNumber(payload, "minOrderValue", values.minOrderValue);
  addNumber(payload, "maxDiscountAmount", values.maxDiscountAmount);
  addNumber(payload, "maxUses", values.maxUses);
  addNumber(payload, "maxUsesPerUser", values.maxUsesPerUser);

  if (values.expiresAt) {
    payload.expiresAt = new Date(values.expiresAt).toISOString();
  }

  // Code is immutable after creation so an issued code never changes meaning.
  if (!isEdit) payload.code = values.code.toUpperCase();

  return payload;
}
