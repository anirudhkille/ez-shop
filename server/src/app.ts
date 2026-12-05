import express from "express";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { shouldCompress } from "./config/compression";
import { corsOptions } from "./config/cors-options";
import { apiLimiter } from "./config/limiter";
import { errorHandler } from "./middlewares/error-handler.middleware";
import { sendResponse } from "./utils/response";
import { getRedisHealth } from "./utils/redis-health";

import addressRoutes from "./modules/address/address.routes";
import adminRoutes from "./modules/admin/admin.routes";
import aiRoutes from "./modules/ai/ai.routes";
import cartRoutes from "./modules/cart/cart.routes";
import categoryRoutes from "./modules/category/category.routes";
import couponRoutes from "./modules/coupon/coupon.routes";
import invoiceRoutes from "./modules/invoice/invoice.routes";
import mapboxRoutes from "./modules/mapbox/mapbox.routes";
import newsletterRoutes from "./modules/newsletter/newsletter.routes";
import orderRoutes from "./modules/order/order.routes";
import paymentRoutes from "./modules/payment/payment.routes";
import productRoutes from "./modules/product/product.routes";
import returnRoutes from "./modules/return/return.routes";
import reviewRoutes from "./modules/review/review.routes";
import uploadRoutes from "./modules/upload/upload.routes";
import userRoutes from "./modules/user/user.routes";
import wishlistRoutes from "./modules/wishlist/wishlist.routes";
import stripeWebhook from "./webhook/stripe.webhook";

const app = express();

app.set("trust proxy", 1);

app.use(helmet());
app.use(cors(corsOptions));
app.use(compression({ filter: shouldCompress, level: 6 }));

// Keep health checks outside the rate limiter so a host probe cannot consume
// the shared API budget or be rejected by Redis-backed limiting.
app.get("/api/health", async (_req, res) => {
  const redisHealth = await getRedisHealth();

  return sendResponse(res, 200, "Server is running", {
    status: "ok",
    uptime: process.uptime(),
    redis: redisHealth,
  });
});

app.use("/api", stripeWebhook);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(apiLimiter);

app.use("/api/address", addressRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/category", categoryRoutes);
app.use("/api/coupon", couponRoutes);
app.use("/api/invoice", invoiceRoutes);
app.use("/api/mapbox", mapboxRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/product", productRoutes);
app.use("/api/returns", returnRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/user", userRoutes);
app.use("/api/wishlist", wishlistRoutes);

app.use((req, res) => {
  return sendResponse(res, 404, "Route not found", { code: "NOT_FOUND" });
});

app.use(errorHandler);

export default app;
