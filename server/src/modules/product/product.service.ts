import { uploadToR2 } from "@/utils/upload-to-r2";
import { AppError } from "@/utils/app-error";
import slugify from "slugify";
import mongoose from "mongoose";
import type { IProduct, IVariant } from "@/modules/product/product.model";
import * as productRepository from "@/modules/product/product.repository";
import type { QueryFilter } from "mongoose";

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

interface FilteredProductsQuery {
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

type ProductFilter = QueryFilter<IProduct> & {
  isNewArrival?: boolean;
  $text?: { $search: string };
};

type FilteredDBQuery = QueryFilter<IProduct> & {
  "variants.sizes.size"?: { $in: string[] };
  "variants.color"?: { $in: string[] };
};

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

    if (item.variantId && item.size) {
      const variant = product.variants.find(
        (v) => String(v._id) === item.variantId,
      );
      const sizeObj = variant?.sizes.find((s) => s.size === item.size);

      if (!sizeObj) {
        return "Selected size or variant is unavailable";
      }

      if (sizeObj.stock < item.quantity) {
        return `Only ${sizeObj.stock} items available for ${product.name} (size ${item.size})`;
      }
    } else {
      if (product.stock < item.quantity) {
        return `Only ${product.stock} items available for ${product.name}`;
      }
    }
  }

  return null;
};

export const postProduct = async (body: ProductBody, files?: UploadedFiles) => {
  const variants: IVariant[] =
    typeof body.variants === "string"
      ? JSON.parse(body.variants)
      : (body.variants ?? []);

  const variantImageMap: VariantImageMap[] =
    typeof body.variantImageMap === "string"
      ? JSON.parse(body.variantImageMap)
      : (body.variantImageMap ?? []);

  if (files && !Array.isArray(files) && files.image) {
    const file = files.image[0];
    const result = await uploadToR2("products", file.buffer);
    body.image = result.url;
  }

  if (files && !Array.isArray(files) && files.variantImages) {
    const variantFiles = files.variantImages;

    let fileIndex = 0;

    for (const map of variantImageMap) {
      const { variantIndex, count } = map;

      variants[variantIndex].images = [];

      for (let i = 0; i < count; i++) {
        const result = await uploadToR2(
          "products/variants",
          variantFiles[fileIndex].buffer,
        );

        variants[variantIndex].images.push(result.url);
        fileIndex++;
      }
    }
  }

  body.slug = slugify(body.name, { lower: true, strict: true });

  const product = await productRepository.create({
    ...body,
    nameLower: body.name.toLowerCase(),
    variants,
    variantImageMap,
  });

  return product;
};

export const getProducts = async (query: ProductQuery, user?: Express.User) => {
  const filter: ProductFilter = {};
  const isAdmin = user?.role === "Admin";

  if (query.publish) {
    if (isAdmin) filter.publish = query.publish === "true";
  } else if (!isAdmin) {
    filter.publish = true;
  }

  if (query.isFeatured) {
    filter.isFeatured = query.isFeatured === "true";
  }

  if (query.isNewArrival) {
    filter.isNewArrival = query.isNewArrival === "true";
  }

  if (query.gender) {
    filter.gender = query.gender as IProduct["gender"];
  }

  if (query.category) {
    filter.category = new mongoose.Types.ObjectId(query.category);
  }

  const search = query.search?.trim();
  if (search) {
    filter.$text = { $search: search };
  }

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
  const variants: IVariant[] =
    typeof body.variants === "string"
      ? JSON.parse(body.variants)
      : (body.variants ?? []);

  if (files && !Array.isArray(files) && files.image) {
    const file = files.image[0];
    const result = await uploadToR2("products", file.buffer);
    body.image = result.url;
  }

  if (files && !Array.isArray(files) && files.variantImages) {
    const variantFiles = files.variantImages;

    for (let i = 0; i < variantFiles.length; i++) {
      const result = await uploadToR2(
        "products/variants",
        variantFiles[i].buffer,
      );

      if (variants[i]) {
        variants[i].images = [result.url];
      }
    }
  }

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

export const getFilteredProducts = async (query: FilteredProductsQuery) => {
  const {
    search,
    category,
    gender,
    type,
    price,
    size,
    color,
    sort,
    minRating,
    page = 1,
    limit = 20,
  } = query;

  const dbQuery: FilteredDBQuery = {
    publish: true,
  };

  if (category) {
    const categories = category
      .split(",")
      .map((id: string) => new mongoose.Types.ObjectId(id));

    dbQuery.category = { $in: categories };
  }

  if (gender) {
    const genders = gender
      .split(",")
      .map((g) => g.toLowerCase()) as IProduct["gender"][];
    dbQuery.gender = { $in: genders };
  }

  if (type) {
    const types = type.split(",");

    if (types.includes("New")) dbQuery.tag = "New";
    if (types.includes("Featured")) dbQuery.isFeatured = true;
    if (types.includes("Sale")) dbQuery.discountPrice = { $gt: 0 };
  }

  if (price) {
    const [min, max] = price.split("-").map(Number);

    dbQuery.$and = dbQuery.$and || [];

    dbQuery.$and.push({
      $or: [
        { discountPrice: { $gte: min, $lte: max } },
        { price: { $gte: min, $lte: max } },
      ],
    });
  }

  if (size) {
    const sizes = size.split(",");
    dbQuery["variants.sizes.size"] = { $in: sizes };
  }

  if (color) {
    const colors = color.split(",");
    dbQuery["variants.color"] = { $in: colors };
  }

  if (minRating) {
    dbQuery.rating = { $gte: Number(minRating) };
  }

  const sortOption = resolveSort(sort);

  const pageNumber = Number(page);
  const limitNumber = Number(limit);
  const skip = (pageNumber - 1) * limitNumber;

  const searchTerm = search?.trim();
  let result: { items: unknown[]; total: number };

  if (searchTerm) {
    result = await productRepository.findFilteredSearch(
      searchTerm,
      dbQuery,
      sortOption,
      skip,
      limitNumber,
    );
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

type SortOption = Record<string, 1 | -1>;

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
    product.category as unknown as mongoose.Types.ObjectId,
  );

  return similarProducts;
};
