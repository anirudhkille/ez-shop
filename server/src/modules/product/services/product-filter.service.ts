import mongoose from "mongoose";
import type { QueryFilter } from "mongoose";

import type { IProduct } from "@/modules/product/product.model";

export interface FilteredProductsQuery {
  search?: string;
  category?: string;
  gender?: string;
  type?: string;
  price?: string;
  size?: string;
  color?: string;
  sort?: string;
  minRating?: string;
  page?: string;
  limit?: string;
}

type FilteredDBQuery = QueryFilter<IProduct> & {
  "variants.sizes.size"?: { $in: string[] };
  "variants.color"?: { $in: string[] };
};

type FilterBuilder = (
  query: FilteredProductsQuery,
  dbQuery: FilteredDBQuery,
) => void;

const addCategoryFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.category) return;

  const categories = query.category
    .split(",")
    .map((id) => new mongoose.Types.ObjectId(id));

  dbQuery.category = { $in: categories };
};

const addGenderFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.gender) return;

  const genders = query.gender
    .split(",")
    .map((gender) => gender.toLowerCase()) as IProduct["gender"][];

  dbQuery.gender = { $in: genders };
};

const addTypeFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.type) return;

  const types = query.type.split(",");

  if (types.includes("New")) dbQuery.tag = "New";
  if (types.includes("Featured")) dbQuery.isFeatured = true;
  if (types.includes("Sale")) dbQuery.discountPrice = { $gt: 0 };
};

const addPriceFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.price) return;

  const [min, max] = query.price.split("-").map(Number);

  dbQuery.$and = dbQuery.$and || [];
  dbQuery.$and.push({
    $or: [
      { discountPrice: { $gte: min, $lte: max } },
      { price: { $gte: min, $lte: max } },
    ],
  });
};

const addSizeFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.size) return;

  dbQuery["variants.sizes.size"] = { $in: query.size.split(",") };
};

const addColorFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.color) return;

  dbQuery["variants.color"] = { $in: query.color.split(",") };
};

const addRatingFilter: FilterBuilder = (query, dbQuery) => {
  if (!query.minRating) return;

  dbQuery.rating = { $gte: Number(query.minRating) };
};

const FILTER_BUILDERS: FilterBuilder[] = [
  addCategoryFilter,
  addGenderFilter,
  addTypeFilter,
  addPriceFilter,
  addSizeFilter,
  addColorFilter,
  addRatingFilter,
];

export const buildFilteredQuery = (
  query: FilteredProductsQuery,
): FilteredDBQuery => {
  const dbQuery: FilteredDBQuery = { publish: true };

  for (const buildFilter of FILTER_BUILDERS) {
    buildFilter(query, dbQuery);
  }

  return dbQuery;
};
