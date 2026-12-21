import { KODI_SIZE } from "@/utils/kodiPricing";

export const DEFAULT_UNIT_WEIGHT_GRAMS = 250;

/**
 * Convert weight entered in Kg per Kodi (20 units) into grams per single unit.
 * Example: 5 Kg/kodi -> 250 grams/unit.
 */
export function kodiKgToUnitGrams(kgPerKodiInput: string | number): number {
  const normalized =
    typeof kgPerKodiInput === "string"
      ? kgPerKodiInput.replace(",", ".").trim()
      : kgPerKodiInput;
  const parsedKg = Number(normalized);

  if (!Number.isFinite(parsedKg) || parsedKg <= 0) {
    return DEFAULT_UNIT_WEIGHT_GRAMS;
  }

  return Math.max(1, Math.round((parsedKg * 1000) / KODI_SIZE));
}

/**
 * Resolve stored `products.weight` to canonical grams per single unit.
 * Supports canonical grams/unit (e.g. 250) as well as legacy rows stored as
 * raw Kg/kodi (<= 19, e.g. 2 or 5) or un-divided Kg*1000/kodi (>= 1000, e.g. 2000 or 5000).
 */
export function resolveProductUnitWeightGrams(rawWeight: unknown): number {
  const parsed = Number(rawWeight);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_UNIT_WEIGHT_GRAMS;
  }

  if (parsed < KODI_SIZE) {
    return Math.max(1, Math.round((parsed * 1000) / KODI_SIZE));
  }

  if (parsed >= 1000) {
    return Math.max(1, Math.round(parsed / KODI_SIZE));
  }

  return Math.round(parsed);
}

/**
 * Convert stored `products.weight` (grams per unit) back to Kg per Kodi (20 units) for Admin display.
 */
export function unitGramsToKodiKg(gramsPerUnit: unknown): number {
  const resolvedGrams = resolveProductUnitWeightGrams(gramsPerUnit);
  return Number(((resolvedGrams * KODI_SIZE) / 1000).toFixed(3));
}

/**
 * Calculate total cart weight summary from cart items.
 */
export function calculateCartWeightSummary(
  items: Array<{ weight?: number; quantity?: number }>
) {
  const totalGrams = (items || []).reduce((sum, item) => {
    const unitWeight = resolveProductUnitWeightGrams(item?.weight);
    const qty = Math.max(0, Number(item?.quantity || 0));
    return sum + unitWeight * qty;
  }, 0);

  const exactKg = Number((totalGrams / 1000).toFixed(2));
  const billableKg = totalGrams > 0 ? Math.max(1, Math.ceil(totalGrams / 1000)) : 0;

  return {
    totalGrams,
    exactKg,
    billableKg,
  };
}
