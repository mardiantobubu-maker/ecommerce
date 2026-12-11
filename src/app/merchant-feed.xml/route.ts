import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { domain } from "@/lib/seo";
import { getProductAbsoluteUrl } from "@/lib/product-url";
import { normalizeProduct } from "@/lib/product-format";
import { buildProductSeoDetails } from "@/lib/product-seo";
import {
  escapeXml,
  mapGoogleProductCategory as mapGoogleCategory,
  mapMerchantAgeGroup as mapAgeGroup,
  mapMerchantGender as mapGender,
  toAbsoluteSiteUrl as toAbsoluteUrl,
} from "@/lib/merchant-xml";
import { KODI_SIZE, calculateKodiPrice } from "@/utils/kodiPricing";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const includeLocal =
    request.nextUrl.searchParams.get("include_local") === "1" ||
    Boolean(process.env.MERCHANT_STORE_CODE?.trim());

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

      const imageLink = toAbsoluteUrl(product.image_url || product.imgs?.previews?.[0]);
      if (!imageLink) return "";

      const seoDetails = buildProductSeoDetails(product);
      const effectiveUnitPrice = Number(product.discountedPrice || product.price || 0);
      const normalUnitPrice = Number(product.price || effectiveUnitPrice || 0);
      if (effectiveUnitPrice <= 0 || normalUnitPrice <= 0) return "";

      const effectivePrice = calculateKodiPrice(effectiveUnitPrice);
      const normalPrice = calculateKodiPrice(normalUnitPrice);
      const hasSale = effectivePrice < normalPrice;
      const productUrl = getProductAbsoluteUrl(domain, product.id, product.title);
      const availability = (Number(product.stock) || 0) > 0 ? "in_stock" : "out_of_stock";

      const additionalImages: string[] = Array.isArray(product.imgs?.previews)
        ? product.imgs.previews
            .map((img: unknown) => toAbsoluteUrl(img))
            .filter((img: string) => Boolean(img) && img !== imageLink)
            .slice(0, 5)
        : [];

      const colors =
        Array.isArray(product.colors) && product.colors.length > 0
          ? product.colors.slice(0, 3).join("/")
          : "";

      const sizes =
        Array.isArray(product.sizes) && product.sizes.length > 0
          ? product.sizes.slice(0, 5).join(", ")
          : "";

      return [
        "    <item>",
        `      <g:id>SRG-${escapeXml(product.id)}</g:id>`,
        `      <g:title>${escapeXml(product.title)}</g:title>`,
        `      <g:description>${escapeXml(seoDetails.schemaDescription)}</g:description>`,
        `      <g:link>${escapeXml(productUrl)}</g:link>`,
        `      <g:image_link>${escapeXml(imageLink)}</g:image_link>`,
        ...additionalImages.map(
          (img) => `      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`
        ),
        `      <g:availability>${availability}</g:availability>`,
        `      <g:price>${normalPrice} IDR</g:price>`,
        ...(hasSale ? [`      <g:sale_price>${effectivePrice} IDR</g:sale_price>`] : []),
        "      <g:brand>Seragam Grosir</g:brand>",
        `      <g:mpn>SRG-${escapeXml(product.id)}</g:mpn>`,
        `      <g:multipack>${KODI_SIZE}</g:multipack>`,
        "      <g:condition>new</g:condition>",
        "      <g:identifier_exists>no</g:identifier_exists>",
        `      <g:google_product_category>${escapeXml(
          mapGoogleCategory(product.title, product.category || "")
        )}</g:google_product_category>`,
        `      <g:product_type>${escapeXml(product.category || "Seragam Sekolah")}</g:product_type>`,
        `      <g:gender>${mapGender(product.gender)}</g:gender>`,
        `      <g:age_group>${mapAgeGroup(product.title, product.category || "")}</g:age_group>`,
        ...(colors ? [`      <g:color>${escapeXml(colors)}</g:color>`] : []),
        ...(sizes ? [`      <g:size>${escapeXml(sizes)}</g:size>`] : []),
        ...(!includeLocal
          ? [
              "      <g:excluded_destination>free_local_listings</g:excluded_destination>",
              "      <g:excluded_destination>local_inventory_ads</g:excluded_destination>",
            ]
          : []),
        "      <g:shipping>",
        "        <g:country>ID</g:country>",
        "        <g:service>Reguler</g:service>",
        "        <g:price>0 IDR</g:price>",
        "      </g:shipping>",
        "    </item>",
      ].join("\n");
    })
    .filter(Boolean)
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Seragam Grosir - Katalog Produk Seragam Sekolah</title>
    <link>${escapeXml(domain)}</link>
    <description>Feed produk resmi Seragam Grosir untuk Google Merchant Center</description>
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
