import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { shouldCompress } from "./config/compression";
import { corsOptions } from "./config/cors-options";
import { apiLimiter } from "./config/limiter";
import { errorHandler } from "./middlewares/error-handler.middleware";
import {
  requestIdMiddleware,
  requestLogger,
} from "./middlewares/request-logger";
import { createRequestTimeout } from "./middlewares/request-timeout";
import { docsRouter } from "./docs/swagger";
import { sendResponse } from "./utils/response";
import { getRedisHealth } from "./utils/redis-health";
import { resolveTrustProxy } from "./utils/lifecycle";
import {
  buildDatabaseHealth,
  getAppVersion,
  isDatabaseConnected,
  isServerReady,
} from "./utils/readiness";

import addressRoutes from "./modules/address/address.routes";
import adminRoutes from "./modules/admin/admin.routes";
import adminOperationsRoutes from "./modules/admin-ops/admin-operations.routes";
import aiRoutes from "./modules/ai/ai.routes";
import cartRoutes from "./modules/cart/cart.routes";
import categoryRoutes from "./modules/category/category.routes";
import couponRoutes from "./modules/coupon/coupon.routes";
import inventoryRoutes from "./modules/inventory/inventory.routes";
import invoiceRoutes from "./modules/invoice/invoice.routes";
import mapboxRoutes from "./modules/mapbox/mapbox.routes";
import newsletterRoutes from "./modules/newsletter/newsletter.routes";
import orderRoutes from "./modules/order/order.routes";
import outboxRoutes from "./modules/outbox/outbox.routes";
import paymentRoutes from "./modules/payment/payment.routes";
import productRoutes from "./modules/product/product.routes";
import returnRoutes from "./modules/return/return.routes";
import reviewRoutes from "./modules/review/review.routes";
import uploadRoutes from "./modules/upload/upload.routes";
import userRoutes from "./modules/user/user.routes";
import wishlistRoutes from "./modules/wishlist/wishlist.routes";
import stripeWebhook from "./webhook/stripe.webhook";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", resolveTrustProxy());
// Explicitly keep weak ETags (Express's safe default) for conditional GETs.
app.set("etag", "weak");

app.use(requestIdMiddleware);
app.use(requestLogger);
app.use(createRequestTimeout());

// API reference. Mounted before Helmet so Swagger UI's inline bootstrap script
// is not blocked by the default CSP, and before the rate limiter because it
// serves static docs rather than API traffic.
app.use("/api/docs", docsRouter);

app.use(helmet());
app.use(cors(corsOptions));
app.use(compression({ filter: shouldCompress, level: 6 }));

// Keep health checks outside the rate limiter and body parsers so a host probe
// cannot consume the shared API budget or be rejected by Redis-backed limiting.
app.get("/api/health", async (_req, res) => {
  const redisHealth = await getRedisHealth();
  const readyState = mongoose.connection.readyState;

  return sendResponse(res, 200, "Server is running", {
    status: "ok",
    uptime: process.uptime(),
    redis: redisHealth,
    db: buildDatabaseHealth(readyState),
    ready: isServerReady(readyState),
    version: getAppVersion(),
  });
});

// Process-only liveness probe: never touches the database or Redis.
app.get("/api/health/live", (_req, res) => {
  return sendResponse(res, 200, "Server is alive", {
    status: "ok",
    uptime: process.uptime(),
    version: getAppVersion(),
  });
});

app.get("/api/health/ready", (_req, res) => {
  const readyState = mongoose.connection.readyState;
  const ready = isServerReady(readyState);

  return sendResponse(
    res,
    ready ? 200 : 503,
    ready ? "Server is ready" : "Server is not ready",
    {
      status: ready ? "ready" : "not_ready",
      ready,
      db: buildDatabaseHealth(readyState),
      databaseConnected: isDatabaseConnected(readyState),
      uptime: process.uptime(),
      version: getAppVersion(),
    },
  );
});

// Stripe signature verification needs the raw body, so this stays ahead of the
// JSON parsers to preserve the existing webhook contract.
app.use("/api", stripeWebhook);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Internal job trigger is protected by a shared secret instead of the public
// rate-limit budget.
app.use("/api/internal/jobs", outboxRoutes);

app.use(apiLimiter);

app.use("/api/address", addressRoutes);
// Admin sub-resources must be mounted before the /api/admin auth router.
app.use("/api/admin/ops", adminOperationsRoutes);
app.use("/api/admin/inventory", inventoryRoutes);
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
