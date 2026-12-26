import { NextResponse } from "next/server";
import { searchRajaOngkirDestinations } from "@/lib/rajaongkir";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim();
  const limitRaw = Number(searchParams.get("limit") || 10);
  const limit = Number.isFinite(limitRaw)
    ? Math.min(25, Math.max(1, Math.round(limitRaw)))
    : 10;

  if (search.length < 3) {
    return NextResponse.json({
      liveAvailable: Boolean(process.env.RAJAONGKIR_API_KEY?.trim()),
      destinations: [],
    });
  }

  const apiKey = process.env.RAJAONGKIR_API_KEY?.trim() || "";
  if (!apiKey) {
    return NextResponse.json({
      liveAvailable: false,
      destinations: [],
      message: "RAJAONGKIR_API_KEY belum dikonfigurasi.",
    });
  }

  try {
    const destinations = await searchRajaOngkirDestinations(
      search,
      limit,
      apiKey
    );
    return NextResponse.json(
      {
        liveAvailable: true,
        destinations,
      },
      destinations.length > 0
        ? {
            headers: {
              "Cache-Control":
                "public, s-maxage=3600, stale-while-revalidate=86400",
            },
          }
        : undefined
    );
  } catch {
    return NextResponse.json(
      { liveAvailable: false, destinations: [] },
      { status: 500 }
    );
  }
}
