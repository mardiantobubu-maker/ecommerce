import { normalizeImageSrc } from "@/lib/image-url";
import { sanitizeSpecificationsObject } from "@/lib/product-seo";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";

/** Normalize raw Supabase product row for UI rendering across shop list and detail views. */
export function normalizeProduct(item: any) {
  if (!item) return null;

  const parseList = (val: unknown, fallback: string[]): string[] => {
    if (Array.isArray(val)) return val;
    if (typeof val === "string") {
      return val
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return fallback;
  };

  const allPrices = [
    item.discounted_price,
    item.price,
    item.discounted_price_panjang,
    item.price_panjang,
  ].filter((p) => p && p > 0);

  const displayPrice = allPrices.length > 0 ? Math.min(...allPrices) : 0;
  const normalPrice = item.price || item.price_panjang || displayPrice;
  const fallbackImage = "/images/products/terbaru-seragam-sd.webp";
  const mainImage = normalizeImageSrc(item.image_url, fallbackImage);
  const normalizeImages = (list: unknown) => {
    const arr = Array.isArray(list) ? list : [mainImage];
    const normalized = arr.map((img) => normalizeImageSrc(img)).filter(Boolean);
    return normalized.length > 0 ? normalized : [mainImage];
  };

  return {
    ...item,
    image_url: mainImage,
    imgs: {
      thumbnails: normalizeImages(item.thumbnails),
      previews: normalizeImages(item.previews),
    },
    discountedPrice: displayPrice,
    price: normalPrice,
    priceLong: item.price_panjang,
    discountedPriceLong: item.discounted_price_panjang,
    size_prices: item.size_prices || {},
    weight: resolveProductUnitWeightGrams(item.weight),
    specifications: sanitizeSpecificationsObject(item.specifications),
    colors: parseList(item.colors, []),
    sizes: parseList(item.sizes, []),
    sleeves: parseList(item.sleeves, []),
  };
}
