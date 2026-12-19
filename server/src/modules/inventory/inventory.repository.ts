import type { PipelineStage } from "mongoose";
import { Types } from "mongoose";

import Order from "@/modules/order/order.model";
import Product from "@/modules/product/product.model";
import type { InventoryProductLike } from "@/modules/inventory/inventory.rows";

export interface RawPaidSaleLine {
  productId: string;
  variantId: string | null;
  size: string | null;
  quantity: number;
}

const PRODUCT_SELECT = "_id name slug image price discountPrice stock variants";

interface PaidUnitsGroup {
  _id: {
    product: Types.ObjectId | string;
    variantId: string | null;
    size: string | null;
  };
  quantity: number;
}

/**
 * Published products only: drafts are not sellable and would inflate stock
 * counts and reorder suggestions.
 */
export const findPublishedProducts = async (): Promise<
  InventoryProductLike[]
> => {
  const products = await Product.find({ publish: true })
    .select(PRODUCT_SELECT)
    .lean();

  return products as unknown as InventoryProductLike[];
};

export const findPublishedProductById = async (
  id: string,
): Promise<InventoryProductLike | null> => {
  const product = await Product.findOne({ _id: id, publish: true })
    .select(PRODUCT_SELECT)
    .lean();

  return (product as unknown as InventoryProductLike | null) ?? null;
};

const buildPaidUnitsPipeline = (
  since: Date,
  productId?: string,
): PipelineStage[] => {
  const match: Record<string, unknown> = {
    paymentStatus: "paid",
    createdAt: { $gte: since },
  };

  if (productId) {
    match["products.product"] = new Types.ObjectId(productId);
  }

  return [
    { $match: match },
    { $unwind: "$products" },
    {
      $group: {
        _id: {
          product: "$products.product",
          variantId: { $ifNull: ["$products.variantId", null] },
          size: { $ifNull: ["$products.size", null] },
        },
        quantity: { $sum: "$products.quantity" },
      },
    },
  ];
};

/**
 * Aggregates paid units per product/variant/size snapshot in a single query.
 * Lines without variantId or size are grouped under null keys and resolved by
 * the service's allocation helper, so legacy orders still contribute demand.
 */
export const aggregatePaidUnitsSince = async (
  since: Date,
  productId?: string,
): Promise<RawPaidSaleLine[]> => {
  const groups = await Order.aggregate<PaidUnitsGroup>(
    buildPaidUnitsPipeline(since, productId),
  );

  return groups.map((group) => ({
    productId: String(group._id.product),
    variantId: group._id.variantId ?? null,
    size: group._id.size ?? null,
    quantity: Number(group.quantity) || 0,
  }));
};
