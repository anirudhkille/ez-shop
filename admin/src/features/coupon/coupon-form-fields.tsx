"use client";

import type { Control } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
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

import type { FormValues } from "@/features/coupon/coupon-form-schema";

interface FieldsProps {
  control: Control<FormValues>;
}

export function CouponDetailsFields({
  control,
  isEdit,
  isPercentage,
}: FieldsProps & { isEdit: boolean; isPercentage: boolean }) {
  return (
    <>
      <FormField
        control={control}
        name="code"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Code</FormLabel>
            <FormControl>
              <Input
                placeholder="SUMMER20"
                disabled={isEdit}
                className="font-mono uppercase"
                {...field}
              />
            </FormControl>
            <FormDescription>
              {isEdit
                ? "The code cannot be changed after creation."
                : "Customers type this at checkout. Letters and numbers only."}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="type"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Discount type</FormLabel>
            <Select onValueChange={field.onChange} defaultValue={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Select a type" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="percentage">Percentage off</SelectItem>
                <SelectItem value="fixed">Fixed amount off</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="value"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{isPercentage ? "Percentage" : "Amount"}</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={0}
                step="any"
                placeholder={isPercentage ? "10" : "500"}
                {...field}
              />
            </FormControl>
            <FormDescription>
              {isPercentage
                ? "Percentage to take off the order subtotal (max 100)."
                : "Flat amount in rupees to take off the order subtotal."}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description</FormLabel>
            <FormControl>
              <Input placeholder="Monsoon sale" {...field} />
            </FormControl>
            <FormDescription>
              Internal note. Never shown to customers.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

function PercentageLimitsFields({ control }: FieldsProps) {
  return (
    <>
      <FormField
        control={control}
        name="maxDiscountAmount"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Maximum discount</FormLabel>
            <FormControl>
              <Input type="number" min={0} placeholder="500" {...field} />
            </FormControl>
            <FormDescription>
              Caps what a large order can take off. Leave blank for no cap.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="maxUsesPerUser"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Uses per customer</FormLabel>
            <FormControl>
              <Input type="number" min={1} placeholder="1" {...field} />
            </FormControl>
            <FormDescription>
              Leave blank to allow repeat use. Not enforced for guest checkout,
              which has no customer identity.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

export function CouponLimitsFields({
  control,
  isPercentage,
}: FieldsProps & { isPercentage: boolean }) {
  return (
    <>
      <FormField
        control={control}
        name="minOrderValue"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Minimum order value</FormLabel>
            <FormControl>
              <Input type="number" min={0} placeholder="999" {...field} />
            </FormControl>
            <FormDescription>Leave blank for no minimum.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      {isPercentage ? <PercentageLimitsFields control={control} /> : null}

      <FormField
        control={control}
        name="maxUses"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Total usage limit</FormLabel>
            <FormControl>
              <Input type="number" min={1} placeholder="100" {...field} />
            </FormControl>
            <FormDescription>
              Leave blank for unlimited redemptions.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="expiresAt"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Expires on</FormLabel>
            <FormControl>
              <Input type="date" {...field} />
            </FormControl>
            <FormDescription>Leave blank for no expiry.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

export function CouponActiveField({ control }: FieldsProps) {
  return (
    <FormField
      control={control}
      name="active"
      render={({ field }) => (
        <FormItem className="flex flex-row items-center justify-between rounded-none border p-4">
          <div className="space-y-0.5">
            <FormLabel>Active</FormLabel>
            <FormDescription>
              Inactive coupons are rejected at checkout.
            </FormDescription>
          </div>
          <FormControl>
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(!!checked)}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}
