import { z } from "zod";

import type { IProduct } from "@/types";

export const variantSizeSchema = z.object({
  size: z.string().min(1, "Size is required"),
  stock: z.number().int().min(0, "Stock must be 0 or more"),
  sku: z.string().optional(),
  price: z.number().optional(),
  discountPrice: z.number().optional(),
});

const variantSchema = z.object({
  color: z.string().min(1, "Color is required"),
  colorCode: z.string().optional(),
  images: z.array(z.string()),
  sizes: z.array(variantSizeSchema),
});

export const formSchema = z.object({
  name: z.string().min(1, { message: "Please enter a product name" }),
  description: z.string().min(1, { message: "Please enter a description" }),
  price: z.number().positive("Price must be a positive number"),
  discountPrice: z.number().optional(),
  stock: z.number().int().min(0, "Stock must be 0 or more"),
  category: z.string().min(1, "Please select a category"),
  image: z.array(z.string()).min(1, { message: "Please upload an image" }),
  publish: z.boolean(),
  gender: z.enum(["men", "women", "unisex"]),
  isFeatured: z.boolean(),
  isBestSellers: z.boolean(),
  tag: z.enum(["Best Seller", "Trending", "Limited", "New", "Hot", "Sale"]),
  imageAlt: z.string().max(160).optional(),
  seoTitle: z.string().max(70).optional(),
  seoDescription: z.string().max(160).optional(),
  seoKeywords: z.string().max(300).optional(),
  variants: z.array(variantSchema),
});

export type FormValues = z.infer<typeof formSchema>;

const asString = (value?: string | null) => value ?? "";
const asNumber = (value?: number | null) => value ?? 0;
const asBoolean = (value?: boolean | null) => value ?? false;
const asGender = (value?: IProduct["gender"]) => value ?? "unisex";
const asTag = (value?: IProduct["tag"]) => value ?? "New";

function resolveCategoryId(category?: IProduct["category"]): string {
  if (!category) return "";
  return typeof category === "string" ? category : category._id;
}

export function getProductDefaults(data?: IProduct | null): FormValues {
  const product = (data ?? {}) as Partial<IProduct>;

  return {
    name: asString(product.name),
    description: asString(product.description),
    price: asNumber(product.price),
    discountPrice: asNumber(product.discountPrice),
    stock: asNumber(product.stock),
    category: resolveCategoryId(product.category),
    image: product.image ? [product.image] : [],
    publish: product.publish ?? true,
    gender: asGender(product.gender),
    isFeatured: asBoolean(product.isFeatured),
    isBestSellers: asBoolean(product.isBestSellers),
    tag: asTag(product.tag),
    imageAlt: asString(product.imageAlt),
    seoTitle: asString(product.seoTitle),
    seoDescription: asString(product.seoDescription),
    seoKeywords: asString(product.seoKeywords),
    variants: product.variants
      ? JSON.parse(JSON.stringify(product.variants))
      : [],
  };
}

export function buildProductPayload(values: FormValues) {
  return {
    name: values.name,
    description: values.description,
    price: values.price,
    discountPrice: values.discountPrice || 0,
    stock: values.stock,
    category: values.category,
    publish: values.publish,
    image: values.image[0] || "",
    gender: values.gender,
    isFeatured: values.isFeatured,
    isBestSellers: values.isBestSellers,
    tag: values.tag,
    imageAlt: values.imageAlt ?? "",
    seoTitle: values.seoTitle ?? "",
    seoDescription: values.seoDescription ?? "",
    seoKeywords: values.seoKeywords ?? "",
    variants: values.variants,
  };
}
