import type { QueryFilter } from "mongoose";

import type { IProduct } from "@/modules/product/product.model";
import Product from "@/modules/product/product.model";

interface ProductFacetsAggregation {
  price: { min?: number; max?: number }[];
  sizes: { _id?: string }[];
  colors: { _id?: string; colorCode?: string }[];
  ratings: { max?: number }[];
}

export const findFacets = async (match: QueryFilter<IProduct>) => {
  const effectivePrice = {
    $cond: [
      { $gt: [{ $ifNull: ["$discountPrice", 0] }, 0] },
      "$discountPrice",
      "$price",
    ],
  };

  const [facets] = await Product.aggregate<ProductFacetsAggregation>([
    { $match: match },
    {
      $facet: {
        price: [
          {
            $group: {
              _id: null,
              min: { $min: effectivePrice },
              max: { $max: effectivePrice },
            },
          },
        ],
        sizes: [
          { $unwind: "$variants" },
          { $unwind: "$variants.sizes" },
          { $group: { _id: "$variants.sizes.size" } },
        ],
        colors: [
          { $unwind: "$variants" },
          {
            $group: {
              _id: "$variants.color",
              colorCode: { $first: "$variants.colorCode" },
            },
          },
        ],
        ratings: [{ $group: { _id: null, max: { $max: "$rating" } } }],
      },
    },
  ]);

  return facets;
};
