import mongoose from "mongoose";

import { env } from "@/config/env.config";
import Order from "@/modules/order/order.model";

/**
 * One-off backfill for legacy delivered orders. The read path already falls
 * back to `updatedAt`, so this can run after the additive schema deploy.
 *
 * Usage: bunx tsx src/scripts/backfill-delivered-at.ts
 */
const run = async () => {
  await mongoose.connect(env.MONGO_URI);

  const result = await Order.updateMany(
    { orderStatus: "delivered", deliveredAt: { $exists: false } },
    [{ $set: { deliveredAt: "$updatedAt" } }],
    { updatePipeline: true },
  );

  console.warn(
    `deliveredAt backfill: matched=${result.matchedCount} modified=${result.modifiedCount}`,
  );

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error("deliveredAt backfill failed", error);
  await mongoose.disconnect();
  process.exit(1);
});
