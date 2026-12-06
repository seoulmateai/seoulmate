import { z } from "zod";

// DB coupons.code VARCHAR(32), 대문자로 저장
export const couponCodeSchema = z
  .string()
  .trim()
  .min(1, "Please enter a coupon code.")
  .max(32, "That coupon code isn't valid.")
  .transform((code) => code.toUpperCase());
