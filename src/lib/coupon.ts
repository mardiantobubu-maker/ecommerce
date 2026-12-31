import { formatRupiah } from "@/utils/kodiPricing";

export interface CouponRecord {
  id?: number | string;
  code?: string;
  discount_type?: "percentage" | "flat" | string;
  discount_value?: number | string | null;
  min_purchase?: number | string | null;
  expiry_date?: string | null;
}

function parseCouponExpiry(expiryDate?: string | null): Date | null {
  if (!expiryDate) return null;
  const trimmed = String(expiryDate).trim();
  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    // Treat DATE values as valid through the end of that local calendar day.
    return new Date(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999);
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getCouponMinPurchase(coupon?: CouponRecord | null): number {
  const value = Number(coupon?.min_purchase ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function validateCoupon(
  coupon: CouponRecord | null | undefined,
  purchaseAmount: number,
  now = new Date()
): string | null {
  if (!coupon) return "Kode kupon tidak ditemukan";

  const expiry = parseCouponExpiry(coupon.expiry_date);
  if (expiry && expiry < now) {
    return "Kode kupon sudah kadaluarsa";
  }

  const minPurchase = getCouponMinPurchase(coupon);
  const safePurchaseAmount = Number.isFinite(purchaseAmount) ? purchaseAmount : 0;
  if (minPurchase > 0 && safePurchaseAmount < minPurchase) {
    const codeLabel = coupon.code ? ` ${coupon.code}` : "";
    return `Minimal pembelian untuk kupon${codeLabel} adalah ${formatRupiah(minPurchase)} (total belanja saat ini ${formatRupiah(Math.round(safePurchaseAmount))}).`;
  }

  return null;
}

export function calculateCouponDiscount(
  coupon: CouponRecord | null | undefined,
  purchaseAmount: number
): number {
  if (!coupon) return 0;
  if (validateCoupon(coupon, purchaseAmount) !== null) return 0;

  const value = Number(coupon.discount_value ?? 0);
  const safePurchaseAmount =
    Number.isFinite(purchaseAmount) && purchaseAmount > 0 ? purchaseAmount : 0;
  if (!Number.isFinite(value) || value <= 0 || safePurchaseAmount <= 0) {
    return 0;
  }

  if (coupon.discount_type === "percentage") {
    return Math.min(safePurchaseAmount, Math.round((safePurchaseAmount * value) / 100));
  }

  return Math.min(safePurchaseAmount, value);
}
