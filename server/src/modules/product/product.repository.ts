import type { IProduct } from "@/modules/product/product.model";
import Product from "@/modules/product/product.model";
import {
  atlasSearchEnabled,
  buildAtlasSearchStage,
  buildPrefixSearchFilter,
  buildTextSearchFilter,
  buildTextSearchSort,
  isAtlasSearchUnavailable,
} from "@/modules/product/product.search";
import type { QueryFilter, PipelineStage, UpdateQuery } from "mongoose";
import { Types } from "mongoose";
import { logger } from "@/config/logger";
import type { TransactionSession } from "@/utils/transaction";

const FILTERED_SELECT =
  "name slug image imageAlt tag price discountPrice rating reviewsCount category variants.colorCode";

const FILTERED_PROJECTION: PipelineStage.Project["$project"] = {
  name: 1,
  slug: 1,
  image: 1,
  imageAlt: 1,
  tag: 1,
  price: 1,
  discountPrice: 1,
  rating: 1,
  reviewsCount: 1,
  category: 1,
  "variants.colorCode": 1,
};

const CATEGORY_LOOKUP: PipelineStage.Lookup = {
  $lookup: {
    from: "categories",
    localField: "category",
    foreignField: "_id",
    as: "category",
    pipeline: [{ $project: { name: 1 } }],
  },
};

const CATEGORY_UNWIND: PipelineStage.Unwind = {
  $unwind: { path: "$category", preserveNullAndEmptyArrays: true },
};

let atlasFallbackLoggedAt = 0;
const ATLAS_FALLBACK_LOG_INTERVAL_MS = 5 * 60 * 1000;

const warnAtlasFallback = (error: unknown) => {
  const now = Date.now();
  if (now - atlasFallbackLoggedAt < ATLAS_FALLBACK_LOG_INTERVAL_MS) return;
  atlasFallbackLoggedAt = now;

  logger.warn(
    { err: error instanceof Error ? error.message : String(error) },
    "Atlas Search is unavailable; falling back to local search",
  );
};

export const create = async (
  data: Partial<IProduct> & { variantImageMap?: unknown },
) => {
  return await Product.create(data);
};

export const find = async (
  filter: QueryFilter<IProduct>,
  skip: number,
  limit: number,
) => {
  return await Product.find(filter)
    .sort({ createdAt: -1, _id: 1 })
    .skip(skip)
    .limit(limit)
    .populate("category");
};

export const countDocuments = async (filter: QueryFilter<IProduct>) => {
  return await Product.countDocuments(filter);
};

export const findById = async (
  id: string | Types.ObjectId,
  session: TransactionSession = null,
) => {
  const query = Product.findById(id).populate("category");
  if (session) query.session(session);
  return await query;
};

export const findByIds = async (ids: (string | Types.ObjectId)[]) => {
  return await Product.find({
    _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
  });
};

/**
 * Atomic decrement, bypassing the update validators. The stock guard is part
 * of the same update, so two concurrent checkouts cannot both pass a read-only
 * stock check and drive inventory below zero.
 */
export const decrementStock = async (
  id: string | Types.ObjectId,
  quantity: number,
  session: TransactionSession = null,
) => {
  return await Product.updateOne(
    { _id: id, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } },
    session ? { session } : {},
  );
};

interface SizeStockChange {
  quantity: number;
  session?: TransactionSession | null;
}

/** Atomic variant-size decrement with the same stock guard. */
export const decrementSizeStock = async (
  id: string | Types.ObjectId,
  variantId: string,
  size: string,
  { quantity, session = null }: SizeStockChange,
) => {
  return await Product.updateOne(
    {
      _id: id,
      variants: {
        $elemMatch: {
          _id: new Types.ObjectId(variantId),
          sizes: { $elemMatch: { size, stock: { $gte: quantity } } },
        },
      },
    },
    { $inc: { "variants.$[variant].sizes.$[size].stock": -quantity } },
    {
      arrayFilters: [
        { "variant._id": new Types.ObjectId(variantId) },
        { "size.size": size, "size.stock": { $gte: quantity } },
      ],
      ...(session ? { session } : {}),
    },
  );
};

/** Atomic product-level restock. The inverse of `decrementStock`. */
export const incrementStock = async (
  id: string | Types.ObjectId,
  quantity: number,
  session: TransactionSession = null,
) => {
  return await Product.updateOne(
    { _id: id },
    { $inc: { stock: quantity } },
    session ? { session } : {},
  );
};

/** Atomic variant-size restock, targeting the exact nested stock field. */
export const incrementSizeStock = async (
  id: string | Types.ObjectId,
  variantId: string,
  size: string,
  { quantity, session = null }: SizeStockChange,
) => {
  return await Product.updateOne(
    {
      _id: id,
      "variants._id": variantId,
      "variants.sizes.size": size,
    },
    { $inc: { "variants.$[variant].sizes.$[size].stock": quantity } },
    {
      arrayFilters: [
        { "variant._id": new Types.ObjectId(variantId) },
        { "size.size": size },
      ],
      ...(session ? { session } : {}),
    },
  );
};

export interface StockIncrementOutcome {
  productFound: boolean;
  applied: boolean;
  duplicate: boolean;
}

/**
 * Distinguishes "already applied" from "product or target is gone" after an
 * idempotent update matched nothing. Only runs on the slow path.
 */
const incrementOutcome = async (
  id: string | Types.ObjectId,
  dedupeKey: string,
  modifiedCount: number,
  session: TransactionSession = null,
): Promise<StockIncrementOutcome> => {
  if (modifiedCount > 0) {
    return { productFound: true, applied: true, duplicate: false };
  }

  const exists = async (filter: Record<string, unknown>) => {
    const query = Product.exists(filter);
    if (session) query.session(session);
    return await query;
  };
  const [product, duplicate] = await Promise.all([
    exists({ _id: id }),
    exists({ _id: id, restockKeys: dedupeKey }),
  ]);

  return {
    productFound: product !== null,
    applied: false,
    duplicate: duplicate !== null,
  };
};

/** Keeps the idempotency ledger bounded; retries happen within days, not months. */
const RESTOCK_KEY_LIMIT = 100;

/**
 * Restocks a product once per dedupe key. The key is stored on the product in
 * the same atomic write as the increment, so a crash after the update cannot
 * increment twice when the return is retried.
 */
export const incrementStockOnce = async (
  id: string | Types.ObjectId,
  quantity: number,
  dedupeKey: string,
  session: TransactionSession = null,
): Promise<StockIncrementOutcome> => {
  const result = await Product.updateOne(
    { _id: id, restockKeys: { $ne: dedupeKey } },
    {
      $inc: { stock: quantity },
      $push: {
        restockKeys: { $each: [dedupeKey], $slice: -RESTOCK_KEY_LIMIT },
      },
    },
    session ? { session } : {},
  );

  return await incrementOutcome(id, dedupeKey, result.modifiedCount, session);
};

/**
 * Both the variant and the size must match on the same variant element. Split
 * conditions could match a different variant that happens to carry the size.
 */
export const sizeRestockFilter = (
  id: string | Types.ObjectId,
  variantId: string,
  size: string,
  dedupeKey: string,
) => ({
  _id: id,
  restockKeys: { $ne: dedupeKey },
  variants: {
    $elemMatch: {
      _id: new Types.ObjectId(variantId),
      sizes: { $elemMatch: { size } },
    },
  },
});

/** Variant-size version of `incrementStockOnce`. */
export const incrementSizeStockOnce = async (
  id: string | Types.ObjectId,
  variantId: string,
  size: string,
  quantity: number,
  dedupeKey: string,
  session: TransactionSession = null,
): Promise<StockIncrementOutcome> => {
  const result = await Product.updateOne(
    sizeRestockFilter(id, variantId, size, dedupeKey),
    {
      $inc: { "variants.$[variant].sizes.$[size].stock": quantity },
      $push: {
        restockKeys: { $each: [dedupeKey], $slice: -RESTOCK_KEY_LIMIT },
      },
    },
    {
      arrayFilters: [
        { "variant._id": new Types.ObjectId(variantId) },
        { "size.size": size },
      ],
      ...(session ? { session } : {}),
    },
  );

  return await incrementOutcome(id, dedupeKey, result.modifiedCount, session);
};

export const findByIdAndUpdate = async (
  id: string | Types.ObjectId,
  data: UpdateQuery<IProduct>,
  session: TransactionSession = null,
) => {
  return await Product.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
    ...(session ? { session } : {}),
  });
};

export const findByIdAndDelete = async (id: string | Types.ObjectId) => {
  const product = await Product.findById(id);
  if (product) await product.deleteOne();
  return product;
};

const findSearchAtlas = async (keyword: string, limit: number) => {
  return await Product.aggregate([
    buildAtlasSearchStage(keyword),
    { $match: { publish: true } },
    { $limit: limit },
    CATEGORY_LOOKUP,
    CATEGORY_UNWIND,
    { $project: FILTERED_PROJECTION },
  ]);
};

const findSearchPrefix = async (keyword: string, limit: number) => {
  return await Product.find({
    ...buildPrefixSearchFilter(keyword),
    publish: true,
  })
    .select(FILTERED_SELECT)
    .populate("category", "name")
    .sort({ createdAt: -1, _id: 1 })
    .limit(limit);
};

const findSearchText = async (keyword: string, limit: number) => {
  return await Product.find(
    { ...buildTextSearchFilter(keyword), publish: true },
    { ...FILTERED_PROJECTION, score: { $meta: "textScore" } },
  )
    .sort(buildTextSearchSort({}))
    .populate("category", "name")
    .limit(limit);
};

export const findSearch = async (keyword: string, limit: number) => {
  if (atlasSearchEnabled()) {
    try {
      return await findSearchAtlas(keyword, limit);
    } catch (error) {
      if (!isAtlasSearchUnavailable(error)) throw error;

      warnAtlasFallback(error);
    }
  }

  const prefixMatches = await findSearchPrefix(keyword, limit);

  if (prefixMatches.length > 0 || keyword.length < 2) {
    return prefixMatches;
  }

  return await findSearchText(keyword, limit);
};

export const findFiltered = async (
  query: QueryFilter<IProduct>,
  sortOption: Record<string, 1 | -1>,
  skip: number,
  limit: number,
) => {
  return await Product.find(query)
    .select(FILTERED_SELECT)
    .populate({ path: "category", select: "name" })
    .sort(sortOption)
    .skip(skip)
    .limit(limit)
    .lean();
};

interface FilteredSearchParams {
  search: string;
  filter: QueryFilter<IProduct>;
  sortOption: Record<string, 1 | -1>;
  skip: number;
  limit: number;
}

const findFilteredSearchAtlas = async ({
  search,
  filter,
  sortOption,
  skip,
  limit,
}: FilteredSearchParams) => {
  const pipeline: PipelineStage[] = [
    buildAtlasSearchStage(search),
    { $match: filter },
    { $addFields: { searchScore: { $meta: "searchScore" } } },
    { $sort: { searchScore: -1, ...sortOption } },
    { $skip: skip },
    { $limit: limit },
    CATEGORY_LOOKUP,
    CATEGORY_UNWIND,
    { $project: FILTERED_PROJECTION },
  ];
  const countPipeline: PipelineStage[] = [
    buildAtlasSearchStage(search),
    { $match: filter },
    { $count: "total" },
  ];

  const [items, count] = await Promise.all([
    Product.aggregate(pipeline),
    Product.aggregate<{ total: number }>(countPipeline),
  ]);

  return { items, total: count[0]?.total ?? 0 };
};

const findFilteredSearchText = async ({
  search,
  filter,
  sortOption,
  skip,
  limit,
}: FilteredSearchParams) => {
  const textFilter = {
    ...filter,
    ...buildTextSearchFilter(search),
  } as QueryFilter<IProduct>;

  const [items, total] = await Promise.all([
    Product.find(textFilter, {
      ...FILTERED_PROJECTION,
      score: { $meta: "textScore" },
    })
      .populate({ path: "category", select: "name" })
      .sort(buildTextSearchSort(sortOption))
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(textFilter),
  ]);

  return { items, total };
};

export const findFilteredSearch = async (params: FilteredSearchParams) => {
  if (atlasSearchEnabled()) {
    try {
      return await findFilteredSearchAtlas(params);
    } catch (error) {
      if (!isAtlasSearchUnavailable(error)) throw error;

      warnAtlasFallback(error);
    }
  }

  return await findFilteredSearchText(params);
};

export const findFeatured = async () => {
  return await Product.find({ publish: true, isFeatured: true })
    .select(
      "name slug image imageAlt reviewsCount rating tag category price discountPrice",
    )
    .populate({ path: "category", select: "name" })
    .limit(8)
    .lean();
};

export const findBestSellers = async () => {
  return await Product.find({ publish: true, isBestSellers: true })
    .select("name slug image imageAlt rating price discountPrice")
    .limit(6)
    .lean();
};

export const countByCategory = async (categoryId: string) => {
  return await Product.countDocuments({ category: categoryId });
};

export const findSimilar = async (id: string, categoryId: Types.ObjectId) => {
  return await Product.find({
    _id: { $ne: new Types.ObjectId(id) },
    category: categoryId,
    publish: true,
  })
    .select(
      "name slug image imageAlt reviewsCount rating tag category price discountPrice",
    )
    .limit(4)
    .lean();
};

export const findByIdSelect = async (id: string, select: string) => {
  return await Product.findById(id).select(select).lean();
};

export { findFacets } from "./product-facets.repository";
