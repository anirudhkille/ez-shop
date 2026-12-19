import express from "express";
import {
  forgotPassword,
  getProfile,
  login,
  resetPassword,
  editProfile,
  updatePassword,
} from "@/modules/admin/admin.controller";
import {
  adminForgotPasswordSchema,
  adminLoginSchema,
  adminProfileUpdateSchema,
  adminResetPasswordSchema,
  adminUpdatePasswordSchema,
} from "@/modules/admin/admin.schema";
import { adminAuthLimiter, authLimiter } from "@/config/limiter";
import { protect } from "@/middlewares/auth.middleware";
import { authorize } from "@/middlewares/authorize.middleware";
import { validate } from "@/middlewares/validate.middleware";
import securityRoutes from "@/modules/security/security.routes";

const router = express.Router();

router.post("/login", adminAuthLimiter, validate(adminLoginSchema), login);
router.post(
  "/forgot-password",
  authLimiter,
  validate(adminForgotPasswordSchema),
  forgotPassword,
);
router.put(
  "/reset-password",
  authLimiter,
  validate(adminResetPasswordSchema),
  resetPassword,
);
router.patch(
  "/profile",
  protect,
  authorize(["Admin"]),
  validate(adminProfileUpdateSchema),
  editProfile,
);
router.get("/profile", protect, authorize(["Admin"]), getProfile);
router.put(
  "/password",
  protect,
  authorize(["Admin"]),
  authLimiter,
  validate(adminUpdatePasswordSchema),
  updatePassword,
);

router.use("/security", securityRoutes);

export default router;
