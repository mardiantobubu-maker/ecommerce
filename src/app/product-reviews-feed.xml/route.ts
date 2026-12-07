import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { domain } from "@/lib/seo";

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

function toIsoTimestamp(value: unknown): string {
  const d = value ? new Date(String(value)) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export async function GET() {
  const [{ data: testimonials, error: revErr }, { data: products, error: prodErr }] =
    await Promise.all([
      supabase
        .from("testimonials")
        .select("id, name, rating, comment, created_at, product_id")
        .not("product_id", "is", null)
        .order("created_at", { ascending: false }),
      supabase.from("products").select("id, title"),
    ]);

  if (revErr || prodErr) {
    const msg = revErr?.message || prodErr?.message || "Failed to load reviews";
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><error>${escapeXml(msg)}</error>`,
      { status: 500, headers: { "Content-Type": "application/xml; charset=utf-8" } }
    );
  }

  const productTitleById = new Map<number, string>();
  for (const p of products || []) {
    productTitleById.set(Number(p.id), String(p.title || ""));
  }

  const reviewsXml = (testimonials || [])
    .map((rev) => {
      const productId = Number(rev.product_id);
      const productTitle = productTitleById.get(productId);
      const ratingNum = Number(rev.rating || 0);
      const comment = String(rev.comment || "").trim();
      const authorName = String(rev.name || "").trim();

      if (!productId || !productTitle || ratingNum < 1 || ratingNum > 5 || !comment || !authorName) {
        return "";
      }

      const productUrl = `${domain}/seragamsekolah-details?id=${productId}`;

      return [
        "    <review>",
        `      <review_id>REV-${escapeXml(rev.id)}</review_id>`,
        "      <reviewer>",
        `        <name>${escapeXml(authorName)}</name>`,
        "      </reviewer>",
        `      <review_timestamp>${escapeXml(toIsoTimestamp(rev.created_at))}</review_timestamp>`,
        `      <content>${escapeXml(comment)}</content>`,
        `      <review_url type="singleton">${escapeXml(productUrl)}#reviews-tabs</review_url>`,
        "      <ratings>",
        `        <overall min="1" max="5">${ratingNum}</overall>`,
        "      </ratings>",
        "      <products>",
        "        <product>",
        "          <product_ids>",
        "            <skus>",
        `              <sku>SRG-${escapeXml(productId)}</sku>`,
        "            </skus>",
        "            <mpns>",
        `              <mpn>SRG-${escapeXml(productId)}</mpn>`,
        "            </mpns>",
        "            <brands>",
        "              <brand>Seragam Grosir</brand>",
        "            </brands>",
        "          </product_ids>",
        `          <product_name>${escapeXml(productTitle)}</product_name>`,
        `          <product_url>${escapeXml(productUrl)}</product_url>`,
        "        </product>",
        "      </products>",
        "    </review>",
      ].join("\n");
    })
    .filter(Boolean)
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:vc="http://www.w3.org/2007/XMLSchema-versioning"
      xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
      xsi:noNamespaceSchemaLocation="http://www.google.com/shopping/reviews/schema/product/2.3/product_reviews.xsd">
  <version>2.3</version>
  <aggregator>
    <name>Seragam Grosir</name>
  </aggregator>
  <publisher>
    <name>Seragam Grosir</name>
  </publisher>
  <reviews>
${reviewsXml}
  </reviews>
</feed>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
