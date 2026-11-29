"use client";

import React from "react";

import { useRouter } from "next/navigation";

import { useForm } from "react-hook-form";

import { toast } from "sonner";

import { zodResolver } from "@hookform/resolvers/zod";

import { clientFetch } from "@/lib/client-api";

import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";

import {
  CouponActiveField,
  CouponDetailsFields,
  CouponLimitsFields,
} from "@/features/coupon/coupon-form-fields";
import {
  buildCouponPayload,
  formSchema,
  type FormValues,
  getCouponDefaults,
} from "@/features/coupon/coupon-form-schema";

import type { ICoupon } from "@/types";

interface CouponFormProps {
  data?: ICoupon | null;
}

export default function CouponForm({ data }: CouponFormProps) {
  const router = useRouter();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getCouponDefaults(data),
  });

  const watchType = form.watch("type");
  const isPercentage = watchType === "percentage";

  // The server rejects a per-user limit on fixed coupons, so clear it rather
  // than letting the user fill it in and then hit an error.
  React.useEffect(() => {
    if (!isPercentage) {
      form.setValue("maxUsesPerUser", "");
      form.setValue("maxDiscountAmount", "");
    }
  }, [isPercentage, form]);

  const onSubmit = async (values: FormValues) => {
    try {
      const response = await clientFetch(
        data ? `/api/coupon/${data._id}` : "/api/coupon",
        {
          method: data ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildCouponPayload(values, Boolean(data))),
        }
      );

      const result = await response.json();

      if (result.success) {
        toast.success(result.message);
        router.push("/dashboard/coupon");
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred");
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <CouponDetailsFields
          control={form.control}
          isEdit={Boolean(data)}
          isPercentage={isPercentage}
        />

        <CouponLimitsFields
          control={form.control}
          isPercentage={isPercentage}
        />

        <CouponActiveField control={form.control} />

        <Button type="submit" className="w-full">
          Save
        </Button>
      </form>
    </Form>
  );
}
