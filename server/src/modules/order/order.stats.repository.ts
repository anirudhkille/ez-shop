import { Types } from "mongoose";

import Order from "@/modules/order/order.model";
import { escapeRegex } from "@/validation/common.schema";

/** Lifetime value for a customer, used by the admin user detail view. */
export const statsByUser = async (userId: string) => {
  const [row] = await Order.aggregate<{
    orderCount: number;
    totalSpent: number;
    itemCount: number;
    lastOrderAt: Date | null;
  }>([
    { $match: { user: new Types.ObjectId(String(userId)) } },
    {
      $group: {
        _id: null,
        orderCount: { $sum: 1 },
        totalSpent: { $sum: "$totalAmount" },
        itemCount: { $sum: { $sum: "$products.quantity" } },
        lastOrderAt: { $max: "$createdAt" },
      },
    },
  ]);

  return {
    orderCount: row?.orderCount ?? 0,
    totalSpent: Math.round((row?.totalSpent ?? 0) * 100) / 100,
    itemCount: row?.itemCount ?? 0,
    lastOrderAt: row?.lastOrderAt ?? null,
  };
};

export const recentByUser = async (userId: string, limit = 10) => {
  return await Order.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate("products.product", "name image price slug");
};

export const findIdsByBuyerSearch = async (search: string, limit = 200) => {
  const pattern = new RegExp(escapeRegex(search), "i");
  const orders = await Order.find({
    $or: [{ name: pattern }, { email: pattern }, { phone: pattern }],
  })
    .select("_id")
    .limit(limit)
    .lean();

  return orders.map((order) => String(order._id));
};
