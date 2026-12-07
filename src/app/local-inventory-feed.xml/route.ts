import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { domain } from "@/lib/seo";
import { normalizeProduct } from "@/lib/product-format";
import { escapeXml } from "@/lib/merchant-xml";
import { KODI_SIZE, calculateKodiPrice } from "@/utils/kodiPricing";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const storeCodeParam = request.nextUrl.searchParams.get("store_code")?.trim();
  const storeCode =
    storeCodeParam || process.env.MERCHANT_STORE_CODE?.trim() || "seragamgrosir";

  const { data: products, error } = await supabase
    .from("products")
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><error>${escapeXml(error.message)}</error>`,
      { status: 500, headers: { "Content-Type": "application/xml; charset=utf-8" } }
    );
  }

  const itemsXml = (products || [])
    .map((raw) => {
      const product = normalizeProduct(raw);
      if (!product || !product.id || !product.title) return "";

      const effectiveUnitPrice = Number(product.discountedPrice || product.price || 0);
      const normalUnitPrice = Number(product.price || effectiveUnitPrice || 0);
      if (effectiveUnitPrice <= 0 || normalUnitPrice <= 0) return "";

      const effectivePrice = calculateKodiPrice(effectiveUnitPrice);
      const normalPrice = calculateKodiPrice(normalUnitPrice);
      const unitStock = Math.max(0, Number(product.stock || 0));
      const quantity = unitStock >= KODI_SIZE ? Math.floor(unitStock / KODI_SIZE) : (unitStock > 0 ? 1 : 0);
      const availability = unitStock > 0 ? "in_stock" : "out_of_stock";
      const hasSale = effectivePrice < normalPrice;

      return [
        "    <item>",
        `      <g:store_code>${escapeXml(storeCode)}</g:store_code>`,
        `      <g:id>SRG-${escapeXml(product.id)}</g:id>`,
        `      <g:quantity>${quantity}</g:quantity>`,
        `      <g:availability>${availability}</g:availability>`,
        `      <g:price>${normalPrice} IDR</g:price>`,
        ...(hasSale ? [`      <g:sale_price>${effectivePrice} IDR</g:sale_price>`] : []),
        "    </item>",
      ].join("\n");
    })
    .filter(Boolean)
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Seragam Grosir - Inventaris Toko Lokal</title>
    <link>${escapeXml(domain)}</link>
    <description>Feed inventaris toko lokal Seragam Grosir untuk Google Merchant Center</description>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
