const LEGACY_LOCAL_WEBP_MAP: Record<string, string> = {
  "/images/categories/seragam-pramuka.png": "/images/categories/seragam-pramuka.webp",
  "/images/categories/seragam-sd.png": "/images/categories/seragam-sd.webp",
  "/images/categories/seragam-sma.png": "/images/categories/seragam-sma.webp",
  "/images/categories/seragam-smp.png": "/images/categories/seragam-smp.webp",
  "/images/categories/topi-sd-smp-sma.jpg": "/images/categories/topi-sd-smp-sma.webp",
  "/images/countdown/countdown-bg.png": "/images/countdown/countdown-bg.webp",
  "/images/hero/hero-bg.png": "/images/hero/hero-bg.webp",
  "/images/hero/og-seragam-sekolah.jpg": "/images/hero/og-seragam-sekolah.webp",
  "/images/hero/seragam-sekolah-kualitas-terbaik.png": "/images/hero/seragam-sekolah-kualitas-terbaik.webp",
  "/images/products/gambar-Koleksi-Seragam-Sekolah.png": "/images/products/gambar-Koleksi-Seragam-Sekolah.webp",
  "/images/products/seragam-pramuka.png": "/images/products/seragam-pramuka.webp",
  "/images/products/seragam-sd.png": "/images/products/terbaru-seragam-sd.webp",
  "/images/products/seragam-sma.png": "/images/products/seragam-sma.webp",
  "/images/products/seragam-smp.png": "/images/products/seragam-smp.webp",
  "/images/products/terbaru-seragam-sd.png": "/images/products/terbaru-seragam-sd.webp",
  "/images/promo/promo-01.png": "/images/promo/promo-01.webp",
  "/images/promo/terbaru-seragam-sd.png": "/images/promo/terbaru-seragam-sd.webp",
  "/images/shapes/newsletter-bg.jpg": "/images/shapes/newsletter-bg.webp",
};

const LEGACY_SUPABASE_ORIGIN = "https://nrunbiazgozefdxixxib.supabase.co";
const CUSTOM_SUPABASE_ORIGIN = "https://sekolah.seragamgrosir.com";

/** Normalize image paths from DB/CMS so relative asset paths always start with "/" for next/image. */
export function normalizeImageSrc(src: unknown, fallback = ""): string {
  if (typeof src !== "string") return fallback;
  const trimmed = src.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith(`${LEGACY_SUPABASE_ORIGIN}/`) || trimmed === LEGACY_SUPABASE_ORIGIN) {
    return `${CUSTOM_SUPABASE_ORIGIN}${trimmed.slice(LEGACY_SUPABASE_ORIGIN.length)}`;
  }

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }

  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }

  const cleanRelative = trimmed.replace(/^\.\//, "");
  const withLeadingSlash = cleanRelative.startsWith("/") ? cleanRelative : `/${cleanRelative}`;

  if (withLeadingSlash in LEGACY_LOCAL_WEBP_MAP) {
    return LEGACY_LOCAL_WEBP_MAP[withLeadingSlash];
  }

  return withLeadingSlash;
}
