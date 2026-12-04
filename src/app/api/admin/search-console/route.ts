import { NextRequest, NextResponse } from "next/server";
import {
  getSearchConsoleAnalytics,
  getSearchConsoleSitemaps,
  inspectUrlInSearchConsole,
  isSearchConsoleConfigured,
  submitSitemapToSearchConsole,
} from "@/lib/google-search-console";
import { domain } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSearchConsoleConfigured()) {
    return NextResponse.json({
      configured: false,
      sitemaps: [],
      analytics: null,
    });
  }

  try {
    const [sitemapResult, analytics] = await Promise.all([
      getSearchConsoleSitemaps(),
      getSearchConsoleAnalytics(28),
    ]);

    return NextResponse.json({
      configured: true,
      siteUrl: sitemapResult.siteUrl,
      sitemaps: sitemapResult.sitemaps,
      analytics,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        configured: true,
        error: err.message || "Gagal mengambil data Google Search Console",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, url, sitemapUrl } = body || {};

    if (!isSearchConsoleConfigured()) {
      return NextResponse.json({
        configured: false,
        skipped: true,
        message: "Kredensial Google Search Console belum dikonfigurasi.",
      });
    }

    if (action === "submit-sitemap") {
      const targetSitemap =
        typeof sitemapUrl === "string" && sitemapUrl.startsWith(domain)
          ? sitemapUrl
          : `${domain}/sitemap.xml`;

      const result = await submitSitemapToSearchConsole(targetSitemap);
      const { sitemaps } = await getSearchConsoleSitemaps();

      return NextResponse.json({
        configured: true,
        ...result,
        sitemaps,
      });
    }

    if (action === "inspect-url") {
      if (!url || typeof url !== "string") {
        return NextResponse.json(
          { error: "URL wajib diisi" },
          { status: 400 }
        );
      }

      const normalizedUrl = url.startsWith("http")
        ? url
        : `${domain}${url.startsWith("/") ? "" : "/"}${url}`;

      if (!normalizedUrl.startsWith(domain)) {
        return NextResponse.json(
          { error: `URL harus berada di bawah domain ${domain}` },
          { status: 400 }
        );
      }

      const inspectionResult = await inspectUrlInSearchConsole(normalizedUrl);
      return NextResponse.json({
        configured: true,
        url: normalizedUrl,
        inspectionResult,
      });
    }

    return NextResponse.json(
      { error: "Action tidak dikenali" },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Terjadi kesalahan pada Google Search Console API" },
      { status: 500 }
    );
  }
}
