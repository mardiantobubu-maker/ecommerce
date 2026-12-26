import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";
import {
  DEFAULT_SHIPPING_COURIERS,
  calculateDomesticShippingCosts,
  normalizeRajaOngkirCourierCode,
} from "@/lib/rajaongkir";

export const dynamic = "force-dynamic";

async function resolveAuthoritativeWeightGrams(
  items: unknown,
  fallbackWeight: unknown
): Promise<number> {
  const clientWeight = Number(fallbackWeight);
  const safeClientWeight =
    Number.isFinite(clientWeight) && clientWeight > 0
      ? Math.round(clientWeight)
      : 0;

  if (!Array.isArray(items) || items.length === 0) {
    return safeClientWeight;
  }

  const normalizedItems = items
    .map((item: any) => ({
      id: item?.id ?? item?.product_id,
      quantity: Math.max(0, Number(item?.quantity || 0)),
      weight: item?.weight,
    }))
    .filter((item) => item.quantity > 0);

  if (normalizedItems.length === 0) {
    return safeClientWeight;
  }

  const productIds = Array.from(
    new Set(
      normalizedItems
        .map((item) => item.id)
        .filter((id) => id !== null && id !== undefined && id !== "")
    )
  );

  const weightMap = new Map<string, number>();
  if (supabaseAdmin && productIds.length > 0) {
    try {
      const { data } = await supabaseAdmin
        .from("products")
        .select("id, weight")
        .in("id", productIds);

      (data || []).forEach((row: any) => {
        if (row?.id !== undefined) {
          weightMap.set(
            String(row.id),
            resolveProductUnitWeightGrams(row.weight)
          );
        }
      });
    } catch {
      // Fallback to client-provided weights if DB lookup fails
    }
  }

  const computedWeight = normalizedItems.reduce((sum, item) => {
    const unitWeight =
      weightMap.get(String(item.id)) ??
      resolveProductUnitWeightGrams(item.weight);
    return sum + unitWeight * item.quantity;
  }, 0);

  return computedWeight > 0 ? computedWeight : safeClientWeight;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { destination, weight, courier, couriers, items } = body || {};

    if (!destination || typeof destination !== "object") {
      return NextResponse.json(
        { error: "Data alamat tujuan wajib diisi" },
        { status: 400 }
      );
    }

    const totalWeightGrams = await resolveAuthoritativeWeightGrams(
      items,
      weight
    );

    const requestedCouriers = Array.isArray(couriers)
      ? couriers.map((c: unknown) => String(c || ""))
      : courier
      ? [String(courier)]
      : [...DEFAULT_SHIPPING_COURIERS];

    const result = await calculateDomesticShippingCosts({
      destination,
      weightGrams: totalWeightGrams,
      couriers: requestedCouriers,
    });

    const singleCode = courier
      ? normalizeRajaOngkirCourierCode(String(courier))
      : Object.keys(result.options)[0] || "jne";
    const primaryOption = result.options[singleCode];

    return NextResponse.json({
      ...result,
      courier: primaryOption?.courier || courier || singleCode,
      cost: primaryOption?.cost ?? 0,
      estimasi: primaryOption?.estimasi || "2-4 hari",
      service: primaryOption?.service || "REG",
      services: primaryOption?.services || [],
    });
  } catch (error) {
    console.error("Shipping cost API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
