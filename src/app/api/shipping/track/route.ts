import { NextResponse } from "next/server";
import { trackWaybill } from "@/lib/courier-tracking";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const courier = searchParams.get("courier") || "";
  const awb = searchParams.get("awb") || "";
  const lastPhoneNumber =
    searchParams.get("last_phone_number") || searchParams.get("phone") || "";

  if (!awb.trim()) {
    return NextResponse.json(
      { error: "Nomor resi (awb) wajib diisi" },
      { status: 400 }
    );
  }

  const result = await trackWaybill(courier, awb, { lastPhoneNumber });
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const courier = String(body?.courier || "");
    const awb = String(body?.awb || "");
    const lastPhoneNumber = String(
      body?.last_phone_number || body?.phone || ""
    );

    if (!awb.trim()) {
      return NextResponse.json(
        { error: "Nomor resi (awb) wajib diisi" },
        { status: 400 }
      );
    }

    const result = await trackWaybill(courier, awb, { lastPhoneNumber });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid" },
      { status: 400 }
    );
  }
}
