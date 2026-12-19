import express from "express";

import {
  bulkUpdateOrderStatus,
  getAttentionOrders,
  getAuditLogs,
  getOverview,
} from "@/modules/admin-ops/admin-operations.controller";
import {
  attentionOrdersQuerySchema,
  auditLogQuerySchema,
  bulkOrderStatusSchema,
} from "@/modules/admin-ops/admin-operations.schema";
import { protect } from "@/middlewares/auth.middleware";
import { authorize } from "@/middlewares/authorize.middleware";
import { validate } from "@/middlewares/validate.middleware";

const router = express.Router();

router.use(protect, authorize(["Admin"]));

router.get("/overview", getOverview);
router.get(
  "/orders/attention",
  validate(attentionOrdersQuerySchema, "query"),
  getAttentionOrders,
);
router.post(
  "/orders/bulk-status",
  validate(bulkOrderStatusSchema),
  bulkUpdateOrderStatus,
);
router.get("/audit-logs", validate(auditLogQuerySchema, "query"), getAuditLogs);

export default router;
