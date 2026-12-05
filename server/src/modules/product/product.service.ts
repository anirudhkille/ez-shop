import { uploadToR2 } from "@/utils/upload-to-r2";
import { AppError } from "@/utils/app-error";
import { logger } from "@/config/logger";
import slugify from "slugify";
import type { Types } from "mongoose";
import type { IProduct, IVariant } from "@/modules/product/product.model";
import * as productRepository from "@/modules/product/product.repository";

export { getProductFacets, resolveSort } from "./product-facets.service";
export { getFilteredProducts, getProducts } from "./product-query.service";

interface VariantImageMap {
  variantIndex: number;
  count: number;
}

interface ProductBody {
  name: string;
  description?: string;
  category?: IProduct["category"];
  price?: number;
  discountPrice?: number;
  gender?: IProduct["gender"];
  stock?: number;
  isFeatured?: boolean;
  isBestSellers?: boolean;
  tag?: string;
  publish?: boolean;
  image?: string;
  slug?: string;
  imageAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  variants?: string | IVariant[];
  variantImageMap?: string | VariantImageMap[];
}

type UploadedFiles =
  Express.Multer.File[] | { [fieldname: string]: Express.Multer.File[] };

export const decrementStock = async (
  items: {
    product: string;
    variantId?: string;
    size?: string;
    quantity: number;
  }[],
) => {
  for (const item of items) {
    if (!item.quantity || item.quantity <= 0) continue;

    if (item.variantId && item.size) {
      const product = await productRepository.findById(item.product);
      if (!product) continue;

      const variant = product.variants.find(
        (v) => String(v._id) === item.variantId,
      );
      const sizeObj = variant?.sizes.find((s) => s.size === item.size);

      if (sizeObj) {
        sizeObj.stock = Math.max(0, sizeObj.stock - item.quantity);
        await product.save();
      }
    } else {
      await productRepository.decrementStock(item.product, item.quantity);
    }
  }
};

export interface StockIncrementItem {
  product: string | Types.ObjectId;
  variantId?: string;
  size?: string;
  color?: string;
  sku?: string;
  quantity: number;
}

export type StockTarget =
  { kind: "variant"; variantId: string; size: string } | { kind: "product" };

interface StockProduct {
  variants?: {
    _id?: unknown;
    color?: string;
    sizes?: { size: string; sku?: string; stock?: number }[];
  }[];
}

/**
 * Mirrors the sale path: variant+size, then the SKU snapshot, then colour+size,
 * and finally the product-level stock. A product edit can regenerate variant
 * ids, which is why the snapshot fallbacks exist.
 */
export const resolveStockTarget = (
  product: StockProduct,
  item: Pick<StockIncrementItem, "variantId" | "size" | "color" | "sku">,
): StockTarget => {
  const variants = product.variants ?? [];

  if (item.variantId && item.size) {
    const variant = variants.find(
      (candidate) => String(candidate._id) === item.variantId,
    );
    const sizeObj = variant?.sizes?.find((entry) => entry.size === item.size);

    if (sizeObj) {
      return {
        kind: "variant",
        variantId: String(variant!._id),
        size: item.size,
      };
    }
  }

  if (item.sku) {
    const matches = variants.flatMap((variant) =>
      (variant.sizes ?? [])
        .filter((sizeObj) => sizeObj.sku === item.sku)
        .map((sizeObj) => ({ variant, size: sizeObj.size })),
    );

    if (matches.length > 0) {
      const preferred = item.color
        ? matches.find((match) => match.variant.color === item.color)
        : undefined;

      if (matches.length > 1 && !preferred) {
        logger.warn(
          { sku: item.sku },
          "Duplicate SKU found while restocking; using the first match",
        );
      }

      const chosen = preferred ?? matches[0];
      return {
        kind: "variant",
        variantId: String(chosen.variant._id),
        size: chosen.size,
      };
    }
  }

  if (item.color && item.size) {
    const variant = variants.find(
      (candidate) => candidate.color === item.color,
    );
    const sizeObj = variant?.sizes?.find((entry) => entry.size === item.size);

    if (sizeObj) {
      return {
        kind: "variant",
        variantId: String(variant!._id),
        size: item.size,
      };
    }
  }

  return { kind: "product" };
};

export interface StockIncrementResult {
  item: StockIncrementItem;
  productFound: boolean;
  target?: StockTarget;
}

export const incrementStock = async (
  items: StockIncrementItem[],
): Promise<StockIncrementResult[]> => {
  const results: StockIncrementResult[] = [];

  for (const item of items) {
    if (!item.quantity || item.quantity <= 0) continue;

    const product = await productRepository.findById(item.product);

    if (!product) {
      results.push({ item, productFound: false });
      continue;
    }

    const target = resolveStockTarget(product, item);

    if (target.kind === "variant") {
      await productRepository.incrementSizeStock(
        product._id,
        target.variantId,
        target.size,
        item.quantity,
      );
    } else {
      await productRepository.incrementStock(product._id, item.quantity);
    }

    results.push({ item, productFound: true, target });
  }

  return results;
};

const stockErrorForItem = (
  item: { variantId?: string; size?: string; quantity: number },
  product: IProduct,
): string | null => {
  if (!item.variantId || !item.size) {
    return product.stock < item.quantity
      ? `Only ${product.stock} items available for ${product.name}`
      : null;
  }

  const variant = product.variants.find(
    (candidate) => String(candidate._id) === item.variantId,
  );
  const sizeObj = variant?.sizes.find((entry) => entry.size === item.size);

  if (!sizeObj) return "Selected size or variant is unavailable";

  return sizeObj.stock < item.quantity
    ? `Only ${sizeObj.stock} items available for ${product.name} (size ${item.size})`
    : null;
};

export const verifyStock = async (
  items: {
    product: string;
    variantId?: string;
    size?: string;
    quantity: number;
  }[],
): Promise<string | null> => {
  for (const item of items) {
    if (!item.quantity || item.quantity <= 0) continue;

    const product = await productRepository.findById(item.product);
    if (!product || !product.publish) {
      return "One or more products are no longer available";
    }

    const error = stockErrorForItem(item, product);
    if (error) return error;
  }

  return null;
};

const parseVariants = (value: ProductBody["variants"]): IVariant[] =>
  typeof value === "string" ? JSON.parse(value) : (value ?? []);

const parseVariantImageMap = (
  value: ProductBody["variantImageMap"],
): VariantImageMap[] =>
  typeof value === "string" ? JSON.parse(value) : (value ?? []);

const uploadMainImage = async (
  files: UploadedFiles | undefined,
  body: ProductBody,
) => {
  if (!files || Array.isArray(files) || !files.image) return;

  const result = await uploadToR2("products", files.image[0].buffer);
  body.image = result.url;
};

const uploadCreatedVariantImages = async (
  files: UploadedFiles | undefined,
  variantImageMap: VariantImageMap[],
  variants: IVariant[],
) => {
  if (!files || Array.isArray(files) || !files.variantImages) return;

  const variantFiles = files.variantImages;
  let fileIndex = 0;

  for (const { variantIndex, count } of variantImageMap) {
    variants[variantIndex].images = [];

    for (let index = 0; index < count; index++) {
      const result = await uploadToR2(
        "products/variants",
        variantFiles[fileIndex].buffer,
      );

      variants[variantIndex].images.push(result.url);
      fileIndex++;
    }
  }
};

const uploadUpdatedVariantImages = async (
  files: UploadedFiles | undefined,
  variants: IVariant[],
) => {
  if (!files || Array.isArray(files) || !files.variantImages) return;

  for (let index = 0; index < files.variantImages.length; index++) {
    const result = await uploadToR2(
      "products/variants",
      files.variantImages[index].buffer,
    );

    if (variants[index]) {
      variants[index].images = [result.url];
    }
  }
};

export const postProduct = async (body: ProductBody, files?: UploadedFiles) => {
  const variants = parseVariants(body.variants);
  const variantImageMap = parseVariantImageMap(body.variantImageMap);

  await uploadMainImage(files, body);
  await uploadCreatedVariantImages(files, variantImageMap, variants);

  body.slug = slugify(body.name, { lower: true, strict: true });

  const product = await productRepository.create({
    ...body,
    nameLower: body.name.toLowerCase(),
    variants,
    variantImageMap,
  });

  return product;
};

export const getProductById = async (id: string) => {
  const product = await productRepository.findById(id);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return product;
};

export const getProductBySlugAndId = async (slug: string, id: string) => {
  const product = await getProductById(id);

  if (product.slug !== slug) {
    return {
      product,
      redirectUrl: `/${product.slug}/${product._id}`,
    };
  }

  return { product };
};

export const updateProduct = async (
  id: string,
  body: ProductBody,
  files?: UploadedFiles,
) => {
  const variants = parseVariants(body.variants);

  await uploadMainImage(files, body);
  await uploadUpdatedVariantImages(files, variants);

  if (body.name) {
    body.slug = slugify(body.name, { lower: true, strict: true });
  }

  const product = await productRepository.findByIdAndUpdate(id, {
    ...body,
    ...(body.name ? { nameLower: body.name.toLowerCase() } : {}),
    variants,
  });

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return product;
};

export const deleteProduct = async (id: string) => {
  const product = await productRepository.findByIdAndDelete(id);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return product;
};

export const getSearchProduct = async (keyword: string, limit: number) => {
  const products = await productRepository.findSearch(keyword, limit);

  return products;
};

export const getFeaturedProducts = async () => {
  const products = await productRepository.findFeatured();

  return products;
};

export const getBestSellers = async () => {
  const products = await productRepository.findBestSellers();

  return products;
};

export const getSimilarProducts = async (id: string) => {
  const product = await productRepository.findByIdSelect(id, "category");

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const similarProducts = await productRepository.findSimilar(
    id,
    product.category as unknown as Types.ObjectId,
  );

  return similarProducts;
};
