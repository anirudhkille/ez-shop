"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import { useForm } from "react-hook-form";

import { toast } from "sonner";

import { zodResolver } from "@hookform/resolvers/zod";

import { clientFetch } from "@/lib/client-api";
import { MAX_PAGE_SIZE } from "@/lib/pagination";

import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";

import AIProductStudio from "@/features/products/ai-product-studio";
import {
  ProductBasicsFields,
  ProductClassificationFields,
  ProductImageField,
  ProductPricingFields,
} from "@/features/products/product-form-details-fields";
import {
  buildProductPayload,
  formSchema,
  type FormValues,
  getProductDefaults,
} from "@/features/products/product-form-schema";
import { ProductSeoFields } from "@/features/products/product-form-seo-fields";
import { useProductStudio } from "@/features/products/product-form-studio";
import { ProductVariantsFields } from "@/features/products/product-form-variant-fields";

import type { ICategory, IProduct } from "@/types";

interface ProductFormProps {
  data?: IProduct | null;
}

export default function ProductForm({ data }: ProductFormProps) {
  const router = useRouter();
  const [categories, setCategories] = useState<ICategory[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getProductDefaults(data),
  });

  useEffect(() => {
    clientFetch(`/api/category?limit=${MAX_PAGE_SIZE}`)
      .then((res) => res.json())
      .then((result) => setCategories(result.data || []))
      .catch(() => toast.error("Failed to load categories"));
  }, []);

  const { getStudioInput, applyStudioResult } = useProductStudio(
    form,
    categories
  );

  const onSubmit = async (values: FormValues) => {
    try {
      const response = await clientFetch(
        data ? `/api/product/${data._id}` : "/api/product",
        {
          method: data ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildProductPayload(values)),
        }
      );

      const result = await response.json();

      if (result.success) {
        toast.success(result.message);
        router.push("/dashboard/products");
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
        <AIProductStudio
          getProductInput={getStudioInput}
          onApply={applyStudioResult}
        />

        <ProductBasicsFields control={form.control} />

        <ProductPricingFields control={form.control} categories={categories} />

        <ProductClassificationFields control={form.control} />

        <ProductImageField control={form.control} productId={data?._id} />

        <ProductSeoFields control={form.control} />

        <ProductVariantsFields control={form.control} />

        <Button type="submit" className="w-full">
          Save
        </Button>
      </form>
    </Form>
  );
}
