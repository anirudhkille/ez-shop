import mongoose from "mongoose";
import type { QueryFilter } from "mongoose";

import { env } from "@/config/env.config";
import { redisCacheStore } from "@/config/redis";
import { createSharedCache } from "@/utils/shared-cache";
import type { IProduct } from "@/modules/product/product.model";
import * as productRepository from "@/modules/product/product.repository";
import { resolveSort } from "@/modules/product/services/product-facets.service";
import {
  buildFilteredQuery,
  type FilteredProductsQuery,
} from "@/modules/product/services/product-filter.service";

interface ProductQuery {
  publish?: string;
  isFeatured?: string;
  isNewArrival?: string;
  search?: string;
  gender?: string;
  category?: string;
  page?: number;
  limit?: number;
}

type ProductFilter = QueryFilter<IProduct> & {
  isNewArrival?: boolean;
  $text?: { $search: string };
};

const applyPublishFilter = (
  query: ProductQuery,
  filter: ProductFilter,
  isAdmin: boolean,
) => {
  if (query.publish && isAdmin) {
    filter.publish = query.publish === "true";
  } else if (!isAdmin) {
    filter.publish = true;
  }
};

const buildProductFilter = (query: ProductQuery, isAdmin: boolean) => {
  const filter: ProductFilter = {};

  applyPublishFilter(query, filter, isAdmin);
  if (query.isFeatured) filter.isFeatured = query.isFeatured === "true";
  if (query.isNewArrival) filter.isNewArrival = query.isNewArrival === "true";
  if (query.gender) filter.gender = query.gender as IProduct["gender"];
  if (query.category) {
    filter.category = new mongoose.Types.ObjectId(query.category);
  }

  const search = query.search?.trim();
  if (search) {
    filter.$text = { $search: search };
  }

  return filter;
};

const fetchProducts = async (query: ProductQuery, user?: Express.User) => {
  const filter = buildProductFilter(query, user?.role === "Admin");

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;

  const skip = (page - 1) * limit;

  const [product, total] = await Promise.all([
    productRepository.find(filter, skip, limit),
    productRepository.countDocuments(filter),
  ]);

  return {
    items: product,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const PRODUCT_LIST_CACHE_TTL_SECONDS = 60;
const PRODUCT_LIST_CACHE_KEY = `ez-shop:${env.NODE_ENV}:v1:cache:products:default-list`;

const productListCache = createSharedCache<
  Awaited<ReturnType<typeof fetchProducts>>
>(PRODUCT_LIST_CACHE_KEY, PRODUCT_LIST_CACHE_TTL_SECONDS, redisCacheStore);

export const getProducts = async (query: ProductQuery, user?: Express.User) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;
  const isAdmin = user?.role === "Admin";

  const cacheEligible =
    !isAdmin &&
    page === 1 &&
    limit === 10 &&
    !query.publish &&
    !query.isFeatured &&
    !query.isNewArrival &&
    !query.search &&
    !query.gender &&
    !query.category;

  if (cacheEligible) {
    return await productListCache.load(() => fetchProducts(query, user));
  }

  return fetchProducts(query, user);
};

export const clearProductListCache = async () => {
  await productListCache.clear();
};

export const getFilteredProducts = async (query: FilteredProductsQuery) => {
  const dbQuery = buildFilteredQuery(query);
  const sortOption = resolveSort(query.sort);
  const pageNumber = Number(query.page ?? 1);
  const limitNumber = Number(query.limit ?? 20);
  const skip = (pageNumber - 1) * limitNumber;
  const searchTerm = query.search?.trim();

  let result: { items: unknown[]; total: number };

  if (searchTerm) {
    result = await productRepository.findFilteredSearch({
      search: searchTerm,
      filter: dbQuery,
      sortOption,
      skip,
      limit: limitNumber,
    });
  } else {
    const [items, total] = await Promise.all([
      productRepository.findFiltered(dbQuery, sortOption, skip, limitNumber),
      productRepository.countDocuments(dbQuery),
    ]);

    result = { items, total };
  }

  return {
    items: result.items,
    pagination: {
      total: result.total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(result.total / limitNumber),
    },
  };
};
