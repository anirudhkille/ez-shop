import type { Path } from "react-hook-form";

import z from "zod";

import {
  RETURN_CONDITIONS,
  RETURN_REASONS,
  type TCreateReturnItem,
  type TReturnableLine,
  type TReturnCondition,
  type TReturnReason,
} from "../types";
import type { TReturnPhotoDraft } from "./return-photos";

export type ReturnFormItem = {
  orderLineId: string;
  selected: boolean;
  quantity: number;
  condition: TReturnCondition | "";
  reason: TReturnReason | "";
};

export type ReturnFormValues = { items: ReturnFormItem[] };

export const buildReturnSchema = (lines: TReturnableLine[]) =>
  z
    .object({
      items: z.array(
        z.object({
          orderLineId: z.string(),
          selected: z.boolean(),
          quantity: z.number().int().min(1),
          condition: z.enum(RETURN_CONDITIONS).or(z.literal("")),
          reason: z.enum(RETURN_REASONS).or(z.literal("")),
        })
      ),
    })
    .superRefine((values, ctx) => {
      values.items.forEach((item, index) => {
        if (!item.selected) return;

        const line = lines.find(
          (candidate) => candidate.orderLineId === item.orderLineId
        );

        if (!line) {
          ctx.addIssue({
            code: "custom",
            path: ["items", index, "orderLineId"],
            message: "This item is no longer available.",
          });
          return;
        }

        if (item.quantity < 1 || item.quantity > line.remainingQuantity) {
          ctx.addIssue({
            code: "custom",
            path: ["items", index, "quantity"],
            message: "Choose a quantity within the available amount.",
          });
        }

        if (!item.condition) {
          ctx.addIssue({
            code: "custom",
            path: ["items", index, "condition"],
            message: "Choose the item's condition.",
          });
        }

        if (!item.reason) {
          ctx.addIssue({
            code: "custom",
            path: ["items", index, "reason"],
            message: "Choose a reason for the return.",
          });
        }
      });
    }) as z.ZodType<ReturnFormValues, ReturnFormValues>;

export const buildReturnDefaults = (
  lines: TReturnableLine[]
): ReturnFormValues => ({
  items: lines.map((line) => ({
    orderLineId: line.orderLineId,
    selected: false,
    quantity: 1,
    condition: "",
    reason: "",
  })),
});

export const returnFieldName = (index: number, key: keyof ReturnFormItem) =>
  `items.${index}.${key}` as Path<ReturnFormValues>;

/** Turns selected form rows plus uploaded photos into the create payload. */
export const buildReturnItems = (
  values: ReturnFormItem[],
  photos: TReturnPhotoDraft[]
): TCreateReturnItem[] =>
  values
    .filter((item) => item.selected)
    .map((item) => ({
      orderLineId: item.orderLineId,
      quantity: item.quantity,
      condition: item.condition as TReturnCondition,
      reason: item.reason as TReturnReason,
      photos: photos
        .filter(
          (photo) =>
            photo.lineId === item.orderLineId &&
            photo.status === "done" &&
            photo.url
        )
        .map((photo) => photo.url as string),
    }));
