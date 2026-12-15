export const KODI_SIZE = 20;
export const MIN_ORDER_PCS = 5;

// Tiered discount tiers
const TIERED_DISCOUNTS = [
  { minKodi: 10, discount: 0.05, label: "10+ Kodi → Diskon 5%" },
  { minKodi: 5, discount: 0.02, label: "5+ Kodi → Diskon 2%" },
];

/**
 * Calculate kodi price from unit price (unit × 20)
 */
export function calculateKodiPrice(unitPrice: number): number {
  return unitPrice * KODI_SIZE;
}

/**
 * Get applicable tiered discount based on total kodi count
 */
export function getKodiDiscount(totalKodi: number): { discount: number; label: string } | null {
  for (const tier of TIERED_DISCOUNTS) {
    if (totalKodi >= tier.minKodi) {
      return { discount: tier.discount, label: tier.label };
    }
  }
  return null;
}

/**
 * Get all discount tiers for display
 */
export function getDiscountTiers() {
  return TIERED_DISCOUNTS.map(t => ({ ...t }));
}

/**
 * Check if a total quantity is valid for B2B (Min 5, Multiple of 5)
 */
export function isValidKodiQuantity(totalPcs: number): boolean {
  return totalPcs >= MIN_ORDER_PCS && totalPcs % 5 === 0;
}

/**
 * Calculate how many kodi from total pieces
 */
export function pcsToKodi(totalPcs: number): number {
  return Math.floor(totalPcs / KODI_SIZE);
}

/**
 * Calculate remaining pcs needed to complete a kodi
 */
export function pcsToNextKodi(totalPcs: number): number {
  if (totalPcs === 0) return KODI_SIZE;
  const remainder = totalPcs % KODI_SIZE;
  return remainder === 0 ? 0 : KODI_SIZE - remainder;
}

/**
 * Format variant breakdown into human-readable summary
 * e.g. "2 Kodi (40 pcs): 10 S (Putih), 20 M (Biru), 10 L (Putih)"
 */
export function formatKodiSummary(breakdown: { [key: string]: number }): string {
  const totalPcs = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
  
  const details = Array.from(new Set(Object.entries(breakdown)
    .filter(([_, qty]) => qty > 0)
    .map(([key]) => {
      const parts = key.split("-");
      return parts[0]; // Only size
    })))
    .join(", ");

  if (totalPcs >= KODI_SIZE) {
    const kodi = (totalPcs / KODI_SIZE).toLocaleString("id-ID");
    return `${kodi} Kodi (${totalPcs} pcs): ${details}`;
  }
  return `${totalPcs} pcs: ${details}`;
}

/**
 * Format price in Indonesian Rupiah
 */
export function formatRupiah(amount: number): string {
  const safeAmount = Number(amount || 0);
  if (isNaN(safeAmount)) return "Rp0";
  return `Rp${safeAmount.toLocaleString("id-ID")}`;
}

const VARIATION_KEYS = ["panjang", "pendek", "pramuka", "sd", "smp", "sma", "smk"] as const;

/**
 * Extract normalized variation key (e.g. 'panjang', 'pendek', 'pramuka') from a label.
 */
export function detectVariationKey(label: string): string {
  const lower = String(label || "").toLowerCase();
  for (const key of VARIATION_KEYS) {
    if (lower.includes(key)) return key;
  }
  return lower.trim() || "pendek";
}

/**
 * Resolve the effective unit price for a given size and variation label,
 * checking size-specific prices first and falling back to variation base prices.
 */
export function resolveVariantUnitPrice(params: {
  size?: string;
  variationLabel?: string;
  sizePrices?: { [size: string]: { [variation: string]: number } } | null;
  unitPricePendek: number;
  unitPricePanjang: number;
}): number {
  const { size, variationLabel, sizePrices, unitPricePendek, unitPricePanjang } = params;
  const variationKey = detectVariationKey(variationLabel || "");
  const isLong = variationKey === "panjang";
  const fallbackKey = isLong ? "panjang" : "pendek";

  const customPrice =
    (size ? sizePrices?.[size]?.[variationKey] : undefined) ??
    (size ? sizePrices?.[size]?.[fallbackKey] : undefined);

  if (customPrice && customPrice > 0) {
    return customPrice;
  }

  return isLong ? unitPricePanjang : unitPricePendek;
}
