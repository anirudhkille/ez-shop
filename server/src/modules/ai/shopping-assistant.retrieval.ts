import type { ShoppingIntent } from "@/modules/ai/ai.schema";
import * as productRepository from "@/modules/product/product.repository";

const ASSISTANT_PRODUCT_LIMIT = 6;
const ASSISTANT_SORT: Record<string, 1 | -1> = { rating: -1, _id: 1 };
const DESCRIPTION_LIMIT = 400;

export interface AssistantSearchHit {
  _id: unknown;
  name?: string;
  slug?: string;
  image?: string;
  imageAlt?: string;
  price?: number;
  discountPrice?: number;
  rating?: number;
  reviewsCount?: number;
  tag?: string;
  category?: { name?: string } | string | null;
}

export interface AssistantProductDoc {
  _id: unknown;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  price: number;
  discountPrice?: number;
  rating?: number;
  reviewsCount?: number;
  tag?: string;
  stock?: number;
  variants?: Array<{
    color?: string;
    colorCode?: string;
    sizes?: Array<{ size: string; stock?: number }>;
  }>;
}

export interface AssistantProduct {
  _id: string;
  name: string;
  slug: string;
  image: string;
  imageAlt?: string;
  price: number;
  discountPrice?: number;
  rating: number;
  reviewsCount: number;
  tag?: string;
  category?: string;
  colors: string[];
  sizes: string[];
}

export interface AssistantProductContext {
  id: string;
  name: string;
  slug: string;
  url: string;
  description: string;
  price: number;
  discountPrice?: number;
  category?: string;
  rating: number;
  reviewsCount: number;
  stock: number;
  colors: string[];
  sizes: Array<{ size: string; stock: number }>;
}

export interface RetrievedAssistantProducts {
  products: AssistantProduct[];
  productContext: AssistantProductContext[];
}

export interface AssistantProductRepository {
  findFilteredSearch(params: {
    search: string;
    filter: Record<string, unknown>;
    sortOption: Record<string, 1 | -1>;
    skip: number;
    limit: number;
  }): Promise<{ items: AssistantSearchHit[]; total: number }>;
  findFiltered(
    filter: Record<string, unknown>,
    sortOption: Record<string, 1 | -1>,
    skip: number,
    limit: number,
  ): Promise<AssistantSearchHit[]>;
  findByIds(ids: string[]): Promise<AssistantProductDoc[]>;
}

export interface AssistantProductDeps {
  repository?: AssistantProductRepository;
}

const defaultRepository: AssistantProductRepository = {
  findFilteredSearch: async (params) => {
    const result = await productRepository.findFilteredSearch(
      params as Parameters<typeof productRepository.findFilteredSearch>[0],
    );

    return {
      items: result.items as unknown as AssistantSearchHit[],
      total: result.total,
    };
  },
  findFiltered: async (filter, sortOption, skip, limit) => {
    const result = await productRepository.findFiltered(
      filter as Parameters<typeof productRepository.findFiltered>[0],
      sortOption,
      skip,
      limit,
    );

    return result as unknown as AssistantSearchHit[];
  },
  findByIds: async (ids) => {
    const result = await productRepository.findByIds(ids);

    return result as unknown as AssistantProductDoc[];
  },
};

const uniqueStrings = (values: Array<string | undefined>) => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed || seen.has(trimmed)) continue;

    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
};

const variantColors = (doc: AssistantProductDoc) =>
  uniqueStrings(
    (doc.variants ?? []).map(
      (variant) => variant.color?.trim() || variant.colorCode?.trim(),
    ),
  );

const availableSizes = (doc: AssistantProductDoc) =>
  uniqueStrings(
    (doc.variants ?? []).flatMap((variant) =>
      (variant.sizes ?? [])
        .filter((size) => (size.stock ?? 0) > 0)
        .map((size) => size.size),
    ),
  );

const sizeStockDetails = (doc: AssistantProductDoc) => {
  const sizes = new Map<string, number>();

  for (const variant of doc.variants ?? []) {
    for (const size of variant.sizes ?? []) {
      const label = size.size?.trim();
      if (!label) continue;

      sizes.set(label, (sizes.get(label) ?? 0) + (size.stock ?? 0));
    }
  }

  return [...sizes.entries()].map(([size, stock]) => ({ size, stock }));
};

const categoryName = (hit: AssistantSearchHit) => {
  if (!hit.category || typeof hit.category === "string") return undefined;

  return hit.category.name?.trim() || undefined;
};

const toAssistantProduct = (
  doc: AssistantProductDoc,
  hit: AssistantSearchHit,
): AssistantProduct => {
  const product: AssistantProduct = {
    _id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    image: doc.image ?? "",
    price: doc.price,
    rating: doc.rating ?? 0,
    reviewsCount: doc.reviewsCount ?? 0,
    colors: variantColors(doc),
    sizes: availableSizes(doc),
  };

  if (doc.imageAlt) product.imageAlt = doc.imageAlt;
  if (typeof doc.discountPrice === "number" && doc.discountPrice > 0) {
    product.discountPrice = doc.discountPrice;
  }
  if (doc.tag) product.tag = doc.tag;

  const category = categoryName(hit);
  if (category) product.category = category;

  return product;
};

export const mapAssistantProducts = (
  hits: AssistantSearchHit[],
  fullDocs: AssistantProductDoc[],
): AssistantProduct[] => {
  const docsById = new Map(
    fullDocs.map((doc) => [String(doc._id), doc] as const),
  );

  return hits.flatMap((hit) => {
    const doc = docsById.get(String(hit._id));

    return doc ? [toAssistantProduct(doc, hit)] : [];
  });
};

const toAssistantProductContext = (
  doc: AssistantProductDoc,
  hit: AssistantSearchHit,
): AssistantProductContext => {
  const id = String(doc._id);
  const context: AssistantProductContext = {
    id,
    name: doc.name,
    slug: doc.slug,
    url: `/${doc.slug}/${id}`,
    description: (doc.description ?? "").trim().slice(0, DESCRIPTION_LIMIT),
    price: doc.price,
    rating: doc.rating ?? 0,
    reviewsCount: doc.reviewsCount ?? 0,
    stock: doc.stock ?? 0,
    colors: variantColors(doc),
    sizes: sizeStockDetails(doc),
  };

  if (typeof doc.discountPrice === "number" && doc.discountPrice > 0) {
    context.discountPrice = doc.discountPrice;
  }

  const category = categoryName(hit);
  if (category) context.category = category;

  return context;
};

const buildAssistantFilter = (intent: ShoppingIntent) => {
  const filter: Record<string, unknown> = { publish: true };

  if (intent.gender) {
    filter.gender = intent.gender;
  }

  if (intent.minPrice !== undefined || intent.maxPrice !== undefined) {
    const range: Record<string, number> = { $gte: intent.minPrice ?? 0 };
    if (intent.maxPrice !== undefined) {
      range.$lte = intent.maxPrice;
    }

    filter.$and = [{ $or: [{ discountPrice: range }, { price: range }] }];
  }

  return filter;
};

const searchAssistantHits = async (
  repository: AssistantProductRepository,
  filter: Record<string, unknown>,
  intent: ShoppingIntent,
  latestUserText: string,
) => {
  if (intent.searchTerms.length === 0) {
    return await repository.findFiltered(
      filter,
      ASSISTANT_SORT,
      0,
      ASSISTANT_PRODUCT_LIMIT,
    );
  }

  const first = await repository.findFilteredSearch({
    search: intent.searchTerms.join(" "),
    filter,
    sortOption: ASSISTANT_SORT,
    skip: 0,
    limit: ASSISTANT_PRODUCT_LIMIT,
  });

  if (first.items.length > 0) return first.items;

  const fallbackText = latestUserText.trim();
  if (!fallbackText) return [];

  const retry = await repository.findFilteredSearch({
    search: fallbackText,
    filter,
    sortOption: ASSISTANT_SORT,
    skip: 0,
    limit: ASSISTANT_PRODUCT_LIMIT,
  });

  return retry.items;
};

export const retrieveAssistantProducts = async (
  intent: ShoppingIntent,
  latestUserText: string,
  deps: AssistantProductDeps = {},
): Promise<RetrievedAssistantProducts> => {
  const repository = deps.repository ?? defaultRepository;
  const filter = buildAssistantFilter(intent);
  const hits = await searchAssistantHits(
    repository,
    filter,
    intent,
    latestUserText,
  );

  const ids = hits.map((hit) => String(hit._id));
  const fullDocs = ids.length > 0 ? await repository.findByIds(ids) : [];
  const docsById = new Map(
    fullDocs.map((doc) => [String(doc._id), doc] as const),
  );

  return {
    products: mapAssistantProducts(hits, fullDocs),
    productContext: hits.flatMap((hit) => {
      const doc = docsById.get(String(hit._id));

      return doc ? [toAssistantProductContext(doc, hit)] : [];
    }),
  };
};
