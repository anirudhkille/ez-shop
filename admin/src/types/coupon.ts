export type ICouponType = "percentage" | "fixed";

export interface ICoupon {
  _id: string;
  code: string;
  type: ICouponType;
  value: number;
  description?: string;
  minOrderValue?: number;
  maxDiscountAmount?: number;
  maxUses?: number;
  usedCount: number;
  maxUsesPerUser?: number;
  expiresAt?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}
