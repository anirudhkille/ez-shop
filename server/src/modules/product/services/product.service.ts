import { deleteFromR2, uploadToR2 } from "@/utils/upload-to-r2";
import { AppError } from "@/utils/app-error";
import { logger } from "@/config/logger";
import { env } from "@/config/env.config";
import { redisCacheStore } from "@/config/redis";
import { createSharedCache } from "@/utils/shared-cache";
import slugify from "slugify";
import { Types } from "mongoose";
import type { IProduct, IVariant } from "@/modules/product/product.model";
import * as productRepository from "@/modules/product/product.repository";
import * as orderRepository from "@/modules/order/order.repository";
import { clearProductListCache } from "@/modules/product/services/product-query.service";
import type { TransactionSession } from "@/utils/transaction";

export { getProductFacets, resolveSort } from "./product-facets.service";
export { getFilteredProducts, getProducts } from "./product-query.service";

const PRODUCT_CACHE_TTL_SECONDS = 60;
const FEATURED_PRODUCTS_CACHE_KEY = `ez-shop:${env.NODE_ENV}:v1:cache:products:featured`;
const BEST_SELLERS_CACHE_KEY = `ez-shop:${env.NODE_ENV}:v1:cache:products:best-sellers`;

const featuredProductsCache = createSharedCache<
  Awaited<ReturnType<typeof productRepository.findFeatured>>
>(FEATURED_PRODUCTS_CACHE_KEY, PRODUCT_CACHE_TTL_SECONDS, redisCacheStore);

const bestSellersCache = createSharedCache<
  Awaited<ReturnType<typeof productRepository.findBestSellers>>
>(BEST_SELLERS_CACHE_KEY, PRODUCT_CACHE_TTL_SECONDS, redisCacheStore);

const clearProductCaches = async () => {
  await Promise.all([
    featuredProductsCache.clear(),
    bestSellersCache.clear(),
    clearProductListCache(),
  ]);
};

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

interface DecrementStockItem {
  product: string;
  variantId?: string;
  size?: string;
  quantity: number;
}

const productUnavailable = () =>
  new AppError("One or more products are no longer available", 400);

const productForStockError = async (
  productId: string,
  session: TransactionSession = null,
) => {
  if (!Types.ObjectId.isValid(productId)) return null;

  const product = await productRepository.findById(productId, session);

  return product && product.publish ? product : null;
};

const decrementVariantLine = async (
  item: DecrementStockItem,
  variantId: string,
  size: string,
  session: TransactionSession = null,
) => {
  if (!Types.ObjectId.isValid(variantId)) {
    throw new AppError("Selected size or variant is unavailable", 400);
  }

  const result = await productRepository.decrementSizeStock(
    item.product,
    variantId,
    size,
    { quantity: item.quantity, session },
  );

  if (result.modifiedCount > 0) return;

  const product = await productForStockError(item.product, session);
  if (!product) throw productUnavailable();

  const variant = product.variants.find(
    (candidate) => String(candidate._id) === variantId,
  );
  const sizeObj = variant?.sizes.find((entry) => entry.size === size);

  if (!sizeObj) {
    throw new AppError("Selected size or variant is unavailable", 400);
  }

  throw new AppError(
    `Only ${sizeObj.stock} items available for ${product.name} (size ${size})`,
    400,
  );
};

/**
 * Decrements one line with a single conditional update. The update only
 * applies when the stock is still sufficient, so the read in `verifyStock`
 * is not what decides the sale.
 */
const decrementLine = async (
  item: DecrementStockItem,
  session: TransactionSession = null,
) => {
  if (!Types.ObjectId.isValid(item.product)) throw productUnavailable();

  if (item.variantId && item.size) {
    await decrementVariantLine(item, item.variantId, item.size, session);
    return;
  }

  const result = await productRepository.decrementStock(
    item.product,
    item.quantity,
    session,
  );

  if (result.modifiedCount > 0) return;

  const product = await productForStockError(item.product, session);
  if (!product) throw productUnavailable();

  throw new AppError(
    `Only ${product.stock} items available for ${product.name}`,
    400,
  );
};

const restoreLine = async (
  item: DecrementStockItem,
  session: TransactionSession = null,
) => {
  try {
    if (item.variantId && item.size) {
      await productRepository.incrementSizeStock(
        item.product,
        item.variantId,
        item.size,
        { quantity: item.quantity, session },
      );
      return;
    }

    await productRepository.incrementStock(
      item.product,
      item.quantity,
      session,
    );
  } catch (error) {
    logger.error(
      {
        productId: item.product,
        variantId: item.variantId,
        size: item.size,
        quantity: item.quantity,
        error: error instanceof Error ? error.message : String(error),
      },
      "Stock rollback failed after a partial checkout deduction",
    );

    // Inside a transaction, swallowing this would let a stock-conflict commit
    // persist a half-restored deduction. Abort the transaction instead.
    if (session) throw error;
  }
};

/**
 * Claims stock for every line. Each line is atomic; if a later line is out of
 * stock, the lines already claimed in this call are put back so the checkout
 * never leaves a half-deducted basket behind.
 *
 * Inside a transaction the rollback writes use the same session, so a
 * committed stock-conflict record still has net-zero stock changes, while an
 * aborted transaction rolls back both the deductions and the restores.
 */
export const decrementStock = async (
  items: DecrementStockItem[],
  session: TransactionSession = null,
) => {
  const claimed: DecrementStockItem[] = [];

  try {
    for (const item of items) {
      if (!item.quantity || item.quantity <= 0) continue;

      await decrementLine(item, session);
      claimed.push(item);
    }
  } catch (error) {
    for (const item of claimed.reverse()) {
      await restoreLine(item, session);
    }

    throw error;
  }
};

export interface StockIncrementItem {
  product: string | Types.ObjectId;
  variantId?: string;
  size?: string;
  color?: string;
  sku?: string;
  quantity: number;
  /** Makes a restock retry idempotent. Omitted on the sale path. */
  dedupeKey?: string;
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
  /** Present when the caller supplied a dedupe key. */
  applied?: boolean;
  duplicate?: boolean;
}

const incrementStockWithDedupe = async (
  product: IProduct,
  item: StockIncrementItem,
  target: StockTarget,
  session: TransactionSession = null,
): Promise<StockIncrementResult> => {
  const outcome =
    target.kind === "variant"
      ? await productRepository.incrementSizeStockOnce(
          product._id,
          target.variantId,
          target.size,
          item.quantity,
          item.dedupeKey!,
          session,
        )
      : await productRepository.incrementStockOnce(
          product._id,
          item.quantity,
          item.dedupeKey!,
          session,
        );

  if (!outcome.productFound) {
    return { item, productFound: false };
  }

  if (!outcome.applied && !outcome.duplicate) {
    throw new AppError("Stock target is no longer available", 409);
  }

  return {
    item,
    productFound: true,
    target,
    applied: outcome.applied,
    duplicate: outcome.duplicate,
  };
};

export const incrementStock = async (
  items: StockIncrementItem[],
  session: TransactionSession = null,
): Promise<StockIncrementResult[]> => {
  const results: StockIncrementResult[] = [];

  for (const item of items) {
    if (!item.quantity || item.quantity <= 0) continue;

    const product = await productRepository.findById(item.product, session);

    if (!product) {
      results.push({ item, productFound: false });
      continue;
    }

    const target = resolveStockTarget(product, item);

    if (item.dedupeKey) {
      results.push(
        await incrementStockWithDedupe(product, item, target, session),
      );
      continue;
    }

    if (target.kind === "variant") {
      await productRepository.incrementSizeStock(
        product._id,
        target.variantId,
        target.size,
        { quantity: item.quantity, session },
      );
    } else {
      await productRepository.incrementStock(
        product._id,
        item.quantity,
        session,
      );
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
  session: TransactionSession = null,
): Promise<string | null> => {
  for (const item of items) {
    if (!item.quantity || item.quantity <= 0) continue;

    const product = await productRepository.findById(item.product, session);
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

const cleanupUploads = async (urls: string[], context: string) => {
  const results = await Promise.allSettled(
    urls.map((url) => deleteFromR2(url)),
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      logger.warn(
        { err: result.reason, url: urls[index], context },
        "Failed to clean up an uploaded image",
      );
    }
  });
};

const uploadMainImage = async (
  files: UploadedFiles | undefined,
  body: ProductBody,
  uploaded: string[],
) => {
  if (!files || Array.isArray(files) || !files.image) return;

  const result = await uploadToR2("products", files.image[0].buffer);
  uploaded.push(result.url);
  body.image = result.url;
};

const uploadCreatedVariantImages = async (
  files: UploadedFiles | undefined,
  variantImageMap: VariantImageMap[],
  variants: IVariant[],
  uploaded: string[],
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

      uploaded.push(result.url);
      variants[variantIndex].images.push(result.url);
      fileIndex++;
    }
  }
};

const uploadUpdatedVariantImages = async (
  files: UploadedFiles | undefined,
  variants: IVariant[],
  uploaded: string[],
) => {
  if (!files || Array.isArray(files) || !files.variantImages) return;

  for (let index = 0; index < files.variantImages.length; index++) {
    const result = await uploadToR2(
      "products/variants",
      files.variantImages[index].buffer,
    );

    uploaded.push(result.url);

    if (variants[index]) {
      variants[index].images = [result.url];
    }
  }
};

export const postProduct = async (body: ProductBody, files?: UploadedFiles) => {
  const variants = parseVariants(body.variants);
  const variantImageMap = parseVariantImageMap(body.variantImageMap);
  const uploaded: string[] = [];

  try {
    await uploadMainImage(files, body, uploaded);
    await uploadCreatedVariantImages(
      files,
      variantImageMap,
      variants,
      uploaded,
    );

    body.slug = slugify(body.name, { lower: true, strict: true });

    const product = await productRepository.create({
      ...body,
      nameLower: body.name.toLowerCase(),
      variants,
      variantImageMap,
    });

    await clearProductCaches();

    return product;
  } catch (error) {
    await cleanupUploads(uploaded, "product create");
    throw error;
  }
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
  const existing = await productRepository.findById(id);

  if (!existing) {
    throw new AppError("Product not found", 404);
  }

  const variants = parseVariants(body.variants);
  const uploaded: string[] = [];

  try {
    await uploadMainImage(files, body, uploaded);
    await uploadUpdatedVariantImages(files, variants, uploaded);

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

    const replaced = imagesReplacedBy(existing, product);
    await cleanupUploads(replaced, "product image replacement");

    await clearProductCaches();

    return product;
  } catch (error) {
    await cleanupUploads(uploaded, "product update");
    throw error;
  }
};

const imagesOf = (product: {
  image?: string;
  variants?: Array<{ images?: string[] }>;
}) =>
  [
    product.image,
    ...(product.variants ?? []).flatMap((v) => v.images ?? []),
  ].filter((url): url is string => Boolean(url));

const imagesReplacedBy = (
  before: { image?: string; variants?: Array<{ images?: string[] }> },
  after: { image?: string; variants?: Array<{ images?: string[] }> },
) => {
  const kept = new Set(imagesOf(after));

  return imagesOf(before).filter((url) => !kept.has(url));
};

export const deleteProduct = async (id: string) => {
  const product = await productRepository.findByIdAndDelete(id);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const variantImages = product.variants.flatMap(
    (variant) => variant.images ?? [],
  );

  // Variant images are never copied into orders, so they can always go. The
  // main image is snapshotted into order lines and must survive while any order
  // still references it.
  const mainImageInUse =
    product.image &&
    (await orderRepository.isImageReferencedByOrders(product.image));

  const images = [
    ...(product.image && !mainImageInUse ? [product.image] : []),
    ...variantImages,
  ];

  await cleanupUploads(images, "product delete");

  await clearProductCaches();

  return product;
};

export const getSearchProduct = async (keyword: string, limit: number) => {
  const products = await productRepository.findSearch(keyword, limit);

  return products;
};

export const getFeaturedProducts = async () => {
  return await featuredProductsCache.load(() =>
    productRepository.findFeatured(),
  );
};

export const getBestSellers = async () => {
  return await bestSellersCache.load(() => productRepository.findBestSellers());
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
