import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { domain } from "@/lib/seo";
import { normalizeProduct } from "@/lib/product-format";
import { buildProductSeoDetails } from "@/lib/product-seo";

export const dynamic = "force-dynamic";

function escapeXml(value: unknown): string {
  const str = String(value ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toAbsoluteUrl(url: unknown): string {
  if (typeof url !== "string" || !url.trim()) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `${domain}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

function mapGoogleCategory(title: string, category: string): string {
  const hay = `${title} ${category}`.toLowerCase();
  if (hay.includes("gesper") || hay.includes("ikat pinggang")) {
    return "Apparel & Accessories > Clothing Accessories > Belts";
  }
  if (hay.includes("dasi")) {
    return "Apparel & Accessories > Clothing Accessories > Neckties";
  }
  if (hay.includes("topi")) {
    return "Apparel & Accessories > Clothing Accessories > Hats";
  }
  return "Apparel & Accessories > Clothing > Uniforms > School Uniforms";
}

function mapGender(gender: unknown): string {
  const g = String(gender || "").toLowerCase();
  if (g.includes("pria") || g.includes("laki") || g.includes("male") || g.includes("cowok")) {
    return "male";
  }
  if (g.includes("wanita") || g.includes("perempuan") || g.includes("female") || g.includes("cewek")) {
    return "female";
  }
  return "unisex";
}

function mapAgeGroup(title: string, category: string): string {
  const hay = `${title} ${category}`.toLowerCase();
  if (hay.includes("sma") || hay.includes("penegak")) {
    return "adult";
  }
  return "kids";
}

export async function GET() {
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
      const effectivePrice = Number(product.discountedPrice || product.price || 0);
      const normalPrice = Number(product.price || effectivePrice || 0);
      if (effectivePrice <= 0 || normalPrice <= 0) return "";

      const hasSale = effectivePrice < normalPrice;
      const productUrl = `${domain}/seragamsekolah-details?id=${product.id}`;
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
