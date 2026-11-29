import mongoose from "mongoose";
import type { QueryFilter } from "mongoose";

import type { IProduct } from "@/modules/product/product.model";
import * as productRepository from "@/modules/product/product.repository";

export type SortOption = Record<string, 1 | -1>;

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

const sizeRank = (size: string): [number, number] => {
  const letterIndex = SIZE_ORDER.indexOf(size.toUpperCase());

  if (letterIndex !== -1) return [0, letterIndex];

  const numeric = Number(size);

  if (!Number.isNaN(numeric)) return [1, numeric];

  return [2, 0];
};

const sortSizes = (sizes: string[]) =>
  [...sizes].sort((a, b) => {
    const [aGroup, aRank] = sizeRank(a);
    const [bGroup, bRank] = sizeRank(b);

    return aGroup - bGroup || aRank - bRank || a.localeCompare(b);
  });

export const getProductFacets = async (query: { category?: string } = {}) => {
  const match: QueryFilter<IProduct> = { publish: true };

  if (query.category) {
    const categoryIds = query.category
      .split(",")
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    if (categoryIds.length) {
      match.category = { $in: categoryIds };
    }
  }

  const facets = await productRepository.findFacets(match);

  const price = facets.price[0];
  const maxRating = Math.min(Math.floor(facets.ratings[0]?.max ?? 0), 5);

  return {
    price: { min: price?.min ?? 0, max: price?.max ?? 0 },
    sizes: sortSizes(
      facets.sizes
        .map((item) => item._id)
        .filter((size): size is string => Boolean(size)),
    ),
    colors: facets.colors
      .filter((item): item is { _id: string; colorCode?: string } =>
        Boolean(item._id),
      )
      .map((item) => ({ label: item._id, hex: item.colorCode ?? "#cccccc" }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    ratings: Array.from({ length: maxRating }, (_, index) => maxRating - index),
  };
};

/**
 * Every sort ends on `_id`. Without a unique tiebreaker the ordering is not
 * deterministic, and skip/limit over a non-deterministic order does not
 * partition the result set: consecutive pages repeat documents and silently
 * drop others. `featured` tied on isFeatured, `rating` tied on rating for every
 * product, and `price-*` led on discountPrice, which most products do not have.
 */
export const resolveSort = (sort?: string): SortOption => {
  let option: SortOption = { createdAt: -1 };

  switch (sort) {
    case "price-low":
      option = { price: 1, discountPrice: 1 };
      break;
    case "price-high":
      option = { price: -1, discountPrice: -1 };
      break;
    case "newest":
      option = { createdAt: -1 };
      break;
    case "featured":
      option = { isFeatured: -1 };
      break;
    case "rating":
      option = { rating: -1 };
      break;
  }

  return { ...option, _id: 1 };
};
