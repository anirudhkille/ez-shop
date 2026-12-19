import { env } from "@/config/env.config";
import { logger } from "@/config/logger";
import { redisCacheStore } from "@/config/redis";
import { uploadToR2, deleteFromR2 } from "@/utils/upload-to-r2";
import { AppError } from "@/utils/app-error";
import { createSharedCache } from "@/utils/shared-cache";
import * as categoryRepository from "@/modules/category/category.repository";
import * as productRepository from "@/modules/product/product.repository";

const CATEGORY_CACHE_TTL_SECONDS = 5 * 60;
const CATEGORY_CACHE_KEY = `ez-shop:${env.NODE_ENV}:v1:cache:categories`;

const categoryCache = createSharedCache<
  Awaited<ReturnType<typeof categoryRepository.findAll>>
>(CATEGORY_CACHE_KEY, CATEGORY_CACHE_TTL_SECONDS, redisCacheStore);

const deleteCategoryImage = async (imageUrl: string) => {
  try {
    await deleteFromR2(imageUrl);
  } catch (error) {
    logger.warn({ err: error, imageUrl }, "Failed to delete category image");
  }
};

export const createCategory = async (
  name: string,
  slug: string,
  file?: Express.Multer.File,
  imageUrl?: string,
) => {
  let finalImageUrl = imageUrl || "";
  let uploaded: string | undefined;

  if (file) {
    const result = await uploadToR2("categories", file.buffer);
    finalImageUrl = result.url;
    uploaded = result.url;
  }

  try {
    const category = await categoryRepository.create({
      name,
      slug,
      image: finalImageUrl,
    });

    await categoryCache.clear();

    return category;
  } catch (error) {
    if (uploaded) await deleteCategoryImage(uploaded);
    throw error;
  }
};

export const getAllCategories = async (page = 1, limit = 10) => {
  const categories = await categoryCache.load(() =>
    categoryRepository.findAll(),
  );

  const start = (page - 1) * limit;
  const total = categories.length;

  return {
    items: categories.slice(start, start + limit),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getCategoryById = async (id: string) => {
  const category = await categoryRepository.findById(id);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
};

const resolveCategoryImage = async (
  currentImage: string | undefined,
  requestedImage: string | undefined,
  file?: Express.Multer.File,
) => {
  if (!file) {
    return { imageUrl: requestedImage ?? currentImage, uploaded: undefined };
  }

  // Upload first. The old object is only deleted after the database points at
  // the replacement, so a failed upload cannot destroy the live image.
  const result = await uploadToR2("categories", file.buffer);

  return { imageUrl: result.url, uploaded: result.url };
};

export const updateCategory = async (
  id: string,
  body: { name?: string; slug?: string; image?: string },
  file?: Express.Multer.File,
) => {
  const category = await categoryRepository.findById(id);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  const { imageUrl, uploaded } = await resolveCategoryImage(
    category.image,
    body.image,
    file,
  );

  let updated;

  try {
    updated = await categoryRepository.updateById(id, {
      name: body.name,
      slug: body.slug,
      image: imageUrl,
    });
  } catch (error) {
    if (uploaded) await deleteCategoryImage(uploaded);
    throw error;
  }

  if (!updated) {
    if (uploaded) await deleteCategoryImage(uploaded);
    throw new AppError("Category not found", 404);
  }

  if (uploaded && category.image && category.image !== uploaded) {
    await deleteCategoryImage(category.image);
  }

  await categoryCache.clear();

  return updated;
};

export const deleteCategory = async (id: string) => {
  const productCount = await productRepository.countByCategory(id);

  if (productCount > 0) {
    throw new AppError(
      "Category still has products and cannot be deleted",
      409,
      "CATEGORY_HAS_PRODUCTS",
    );
  }

  const category = await categoryRepository.deleteById(id);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  if (category.image) {
    await deleteCategoryImage(category.image);
  }

  await categoryCache.clear();

  return category;
};
