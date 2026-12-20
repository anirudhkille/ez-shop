import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

import { useSearchParams } from "react-router";

import { useCategories } from "@/features/category";
import type { TCategory } from "@/features/category";

import {
  buildFacetParams,
  buildFilterParams,
} from "../lib/build-filter-params";
import { PRICE_MIN } from "../lib/constants";
import {
  countActiveFilters,
  defaultFilters,
  type FilterState,
  isPriceNarrowed,
  priceCeiling,
  resetFilters,
} from "../lib/filters";
import { useFilteredProducts, useProductFacets } from "./use-product";

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating", label: "Top Rated" },
  { value: "newest", label: "Newest" },
];

const CATEGORY_PARAM = "category";

const matchesCategory = (cat: TCategory, key: string) =>
  cat._id === key ||
  cat.slug === key ||
  cat.name.toLowerCase() === key.toLowerCase();

const parseCategoryKeys = (categoryParam: string) =>
  categoryParam.split(",").filter(Boolean);

const resolveCategoryIds = (
  categoryParam: string,
  categories?: TCategory[]
) => {
  if (!categoryParam || !categories) return [];

  return parseCategoryKeys(categoryParam)
    .map((key) => categories.find((cat) => matchesCategory(cat, key))?._id)
    .filter((id): id is string => Boolean(id));
};

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

export type FilterChip = {
  label: string;
  remove: () => void;
};

const sortOptionFor = (sortBy: string) =>
  SORT_OPTIONS.find((option) => option.value === sortBy) ?? SORT_OPTIONS[0];

const categoryLabelFor = (categoryParam: string, categories?: TCategory[]) => {
  if (!categoryParam) return "All";

  const names = parseCategoryKeys(categoryParam).map(
    (key) => categories?.find((cat) => matchesCategory(cat, key))?.name ?? key
  );

  return names.length ? names.join(", ") : "All";
};

function usePriceRangeSync(
  priceMax: number,
  setFilters: Dispatch<SetStateAction<FilterState>>
) {
  const previousPriceMax = useRef(priceMax);

  useEffect(() => {
    const previous = previousPriceMax.current;
    previousPriceMax.current = priceMax;

    setFilters((current) => {
      const atCeiling = current.priceRange[1] >= previous;
      const nextMax = atCeiling
        ? priceMax
        : Math.min(current.priceRange[1], priceMax);

      if (nextMax === current.priceRange[1]) return current;

      return { ...current, priceRange: [current.priceRange[0], nextMax] };
    });
  }, [priceMax, setFilters]);
}

const buildChips = ({
  filters,
  priceMax,
  categoryMap,
  removeFrom,
  resetRating,
  resetPrice,
}: {
  filters: FilterState;
  priceMax: number;
  categoryMap: Record<string, string>;
  removeFrom: (key: "categories" | "colors" | "sizes", value: string) => void;
  resetRating: () => void;
  resetPrice: () => void;
}) => {
  const chips: FilterChip[] = [
    ...filters.categories.map((category) => ({
      label: categoryMap[category] || category,
      remove: () => removeFrom("categories", category),
    })),
    ...filters.colors.map((color) => ({
      label: color,
      remove: () => removeFrom("colors", color),
    })),
    ...filters.sizes.map((size) => ({
      label: `Size ${size}`,
      remove: () => removeFrom("sizes", size),
    })),
  ];

  if (filters.minRating > 0) {
    chips.push({
      label: `${filters.minRating}★ & up`,
      remove: resetRating,
    });
  }

  if (isPriceNarrowed(filters, priceMax)) {
    chips.push({
      label: `≤₹${filters.priceRange[1]}`,
      remove: resetPrice,
    });
  }

  return chips;
};

const paginatedFor = (
  data: ReturnType<typeof useFilteredProducts>["data"]
) => ({
  products: data?.pages.flatMap((page) => page.data) ?? [],
  total: data?.pages[0]?.pagination.total ?? 0,
});

export const useProductFilters = () => {
  const { data: categories } = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get(CATEGORY_PARAM) ?? "";

  const categoryIds = useMemo(
    () => resolveCategoryIds(categoryParam, categories),
    [categories, categoryParam]
  );

  const [sortBy, setSortBy] = useState("featured");
  const [sortOpen, setSortOpen] = useState(false);
  const [showFilter, setShowFilter] = useState(true);
  const [baseFilters, setBaseFilters] = useState<FilterState>(defaultFilters);

  // The URL owns the category selection. Deriving it here means a page
  // reload, a StrictMode render, or a late categories response can never
  // wipe a valid category param out of the URL.
  const filters = useMemo(
    () => ({ ...baseFilters, categories: categoryIds }),
    [baseFilters, categoryIds]
  );
  const filtersRef = useRef(filters);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  const syncCategoryParam = useCallback(
    (ids: string[]) => {
      if (!categories) return;

      const nextCategory = ids
        .map((id) => categories.find((cat) => cat._id === id)?.slug)
        .filter(Boolean)
        .join(",");

      if (nextCategory === categoryParam) return;

      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);

          if (nextCategory) next.set(CATEGORY_PARAM, nextCategory);
          else next.delete(CATEGORY_PARAM);

          return next;
        },
        { replace: true }
      );
    },
    [categories, categoryParam, setSearchParams]
  );

  const setFilters = useCallback<Dispatch<SetStateAction<FilterState>>>(
    (action) => {
      const current = filtersRef.current;
      const next = typeof action === "function" ? action(current) : action;

      if (next === current) return;

      setBaseFilters({ ...next, categories: [] });

      if (!sameList(next.categories, current.categories)) {
        syncCategoryParam(next.categories);
      }
    },
    [syncCategoryParam]
  );

  const facetParams = useMemo(() => buildFacetParams(filters), [filters]);
  const { data: facets } = useProductFacets(facetParams);
  const priceMax = priceCeiling(facets?.price.max);
  usePriceRangeSync(priceMax, setFilters);

  const categoryMap = useMemo(() => {
    const map: Record<string, string> = {};

    categories?.forEach((cat: TCategory) => {
      map[cat._id] = cat.name;
    });

    return map;
  }, [categories]);

  const selectedCategoryLabel = useMemo(
    () => categoryLabelFor(categoryParam, categories),
    [categories, categoryParam]
  );

  const queryParams = useMemo(
    () => buildFilterParams(filters, sortBy, priceMax),
    [filters, sortBy, priceMax]
  );

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useFilteredProducts(queryParams);

  const { products, total } = paginatedFor(data);

  const activeFilterCount = countActiveFilters(filters, priceMax);
  const activeSort = sortOptionFor(sortBy);

  const clearFilters = () => setFilters(resetFilters(priceMax));

  const removeFrom = <K extends "categories" | "colors" | "sizes">(
    key: K,
    value: string
  ) =>
    setFilters((current) => ({
      ...current,
      [key]: current[key].filter((entry) => entry !== value),
    }));

  // The ref is only read when a chip handler runs, not during render.
  // oxlint-disable-next-line react/refs
  const chips = buildChips({
    filters,
    priceMax,
    categoryMap,
    removeFrom,
    resetRating: () => setFilters((f) => ({ ...f, minRating: 0 })),
    resetPrice: () =>
      setFilters((f) => ({ ...f, priceRange: [PRICE_MIN, priceMax] })),
  });

  return {
    filters,
    setFilters,
    clearFilters,
    sortBy,
    setSortBy,
    sortOpen,
    setSortOpen,
    showFilter,
    setShowFilter,
    products,
    total,
    isLoading,
    activeFilterCount,
    activeSort,
    selectedCategoryLabel,
    chips,
    fetchNextPage,
    canLoadMore: !!hasNextPage && !isFetchingNextPage,
  };
};
