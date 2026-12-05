export interface IVariantSize {
  size: string;
  stock: number;
  sku?: string;
  price?: number;
  discountPrice?: number;
}

export interface IVariant {
  color: string;
  colorCode?: string;
  images: string[];
  sizes: IVariantSize[];
}

export interface IProduct {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  category: string | { _id: string; name: string };
  price: number;
  discountPrice?: number;
  image: string;
  variants?: IVariant[];
  gender: "men" | "women" | "unisex";
  stock: number;
  isFeatured: boolean;
  isBestSellers: boolean;
  rating?: number;
  reviewsCount?: number;
  tag: "Best Seller" | "Trending" | "Limited" | "New" | "Hot" | "Sale";
  publish: boolean;
  imageAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  createdAt: string;
  updatedAt: string;
}
