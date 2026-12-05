import express from "express";

import { protect } from "@/middlewares/auth.middleware";
import { authorize } from "@/middlewares/authorize.middleware";
import { upload } from "@/middlewares/upload.middleware";
import { validate } from "@/middlewares/validate.middleware";
import {
  cancelMyReturn,
  createReturn,
  getMyReturn,
  getMyReturns,
  getReturn,
  getReturns,
  refundReturn,
  updateReturnStatus,
  uploadReturnPhoto,
} from "@/modules/return/return.controller";
import {
  createReturnSchema,
  refundReturnSchema,
  returnAdminListQuerySchema,
  returnIdParamSchema,
  returnMyListQuerySchema,
  returnStatusUpdateSchema,
} from "@/modules/return/return.schema";

const router = express.Router();

router.post("/", protect, validate(createReturnSchema), createReturn);

// Static paths must be registered before the admin `/:id` route.
router.get(
  "/my",
  protect,
  validate(returnMyListQuerySchema, "query"),
  getMyReturns,
);
router.get(
  "/my/:id",
  protect,
  validate(returnIdParamSchema, "params"),
  getMyReturn,
);
router.patch(
  "/my/:id/cancel",
  protect,
  validate(returnIdParamSchema, "params"),
  cancelMyReturn,
);
router.post("/photos", protect, upload.single("file"), uploadReturnPhoto);

router.get(
  "/",
  protect,
  authorize(["Admin"]),
  validate(returnAdminListQuerySchema, "query"),
  getReturns,
);
router.get(
  "/:id",
  protect,
  authorize(["Admin"]),
  validate(returnIdParamSchema, "params"),
  getReturn,
);
router.patch(
  "/:id/status",
  protect,
  authorize(["Admin"]),
  validate(returnIdParamSchema, "params"),
  validate(returnStatusUpdateSchema),
  updateReturnStatus,
);
router.post(
  "/:id/refund",
  protect,
  authorize(["Admin"]),
  validate(returnIdParamSchema, "params"),
  validate(refundReturnSchema),
  refundReturn,
);

export default router;
