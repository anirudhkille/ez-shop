import express from "express";

import { protect } from "@/middlewares/auth.middleware";
import { authorize } from "@/middlewares/authorize.middleware";
import { validate } from "@/middlewares/validate.middleware";
import {
  getInventoryOverview,
  getProductForecast,
  getReorderPlan,
  getStockHealth,
} from "@/modules/inventory/inventory.controller";
import {
  inventoryForecastQuerySchema,
  inventoryOverviewQuerySchema,
  inventoryProductParamsSchema,
  inventoryReorderQuerySchema,
  inventoryStockQuerySchema,
} from "@/modules/inventory/inventory.schema";

const router = express.Router();

router.use(protect, authorize(["Admin"]));

router.get(
  "/overview",
  validate(inventoryOverviewQuerySchema, "query"),
  getInventoryOverview,
);
router.get(
  "/stock",
  validate(inventoryStockQuerySchema, "query"),
  getStockHealth,
);
router.get(
  "/forecast",
  validate(inventoryForecastQuerySchema, "query"),
  getProductForecast,
);
router.get(
  "/forecast/:productId",
  validate(inventoryProductParamsSchema, "params"),
  validate(inventoryOverviewQuerySchema, "query"),
  getProductForecast,
);
router.get(
  "/reorder",
  validate(inventoryReorderQuerySchema, "query"),
  getReorderPlan,
);

export default router;
