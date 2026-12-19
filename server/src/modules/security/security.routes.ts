import express from "express";

import { protect } from "@/middlewares/auth.middleware";
import { authorize } from "@/middlewares/authorize.middleware";
import { validate } from "@/middlewares/validate.middleware";
import {
  deleteSecurityLockout,
  getSecurityEvents,
  getSecurityLockouts,
  getSecuritySessions,
} from "@/modules/security/security.controller";
import {
  securityEventsQuerySchema,
  securityLockoutIdParamSchema,
  securityLockoutsQuerySchema,
  securitySessionsQuerySchema,
} from "@/modules/security/security.schema";

const router = express.Router();

router.use(protect, authorize(["Admin"]));

router.get(
  "/events",
  validate(securityEventsQuerySchema, "query"),
  getSecurityEvents,
);
router.get(
  "/sessions",
  validate(securitySessionsQuerySchema, "query"),
  getSecuritySessions,
);
router.get(
  "/lockouts",
  validate(securityLockoutsQuerySchema, "query"),
  getSecurityLockouts,
);
router.delete(
  "/lockouts/:id",
  validate(securityLockoutIdParamSchema, "params"),
  deleteSecurityLockout,
);

export default router;
