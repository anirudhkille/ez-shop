"use client";

import type { UseFormReturn } from "react-hook-form";

import { toast } from "sonner";

import type { ProductStudioResult } from "@/features/products/ai-product-studio";
import type { FormValues } from "@/features/products/product-form-schema";

import type { ICategory } from "@/types";

export function useProductStudio(
  form: UseFormReturn<FormValues>,
  categories: ICategory[]
) {
  const getStudioInput = () => {
    const values = form.getValues();
    const categoryName = categories.find(
      (category) => category._id === values.category
    )?.name;

    return {
      name: values.name || undefined,
      description: values.description
        ? values.description.slice(0, 2000)
        : undefined,
      category: categoryName,
      gender: values.gender,
      price: values.price || undefined,
      discountPrice: values.discountPrice || undefined,
      tag: values.tag,
      colors: values.variants
        .map((variant) => variant.color)
        .filter((color) => color.trim() !== "")
        .slice(0, 10),
      sizes: [
        ...new Set(
          values.variants.flatMap((variant) =>
            variant.sizes.map((size) => size.size).filter(Boolean)
          )
        ),
      ].slice(0, 20),
      image: values.image[0] || undefined,
    };
  };

  const applyStudioValues = (result: ProductStudioResult) => {
    form.setValue("name", result.name, {
      shouldDirty: true,
      shouldValidate: true,
    });
    form.setValue("description", result.description, {
      shouldDirty: true,
      shouldValidate: true,
    });
    form.setValue("tag", result.tag, {
      shouldDirty: true,
      shouldValidate: true,
    });
    form.setValue("gender", result.gender, {
      shouldDirty: true,
      shouldValidate: true,
    });
    if (result.imageAlt) {
      form.setValue("imageAlt", result.imageAlt, { shouldDirty: true });
    }
    form.setValue("seoTitle", result.seoTitle, { shouldDirty: true });
    form.setValue("seoDescription", result.seoDescription, {
      shouldDirty: true,
    });
    form.setValue("seoKeywords", result.keywords.join(", ").slice(0, 300), {
      shouldDirty: true,
    });

    toast.success("AI content applied. Review it before saving.");
  };

  const applyStudioResult = (result: ProductStudioResult) => {
    if (!form.formState.isDirty) {
      applyStudioValues(result);
      return;
    }

    toast("Replace the current product content?", {
      description: "Unsaved edits will be overwritten by the AI draft.",
      duration: 10000,
      action: {
        label: "Replace",
        onClick: () => applyStudioValues(result),
      },
    });
  };

  return { getStudioInput, applyStudioResult };
}
