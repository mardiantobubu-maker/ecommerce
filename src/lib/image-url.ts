/** Normalize image paths from DB/CMS so relative asset paths always start with "/" for next/image. */
export function normalizeImageSrc(src: unknown, fallback = ""): string {
  if (typeof src !== "string") return fallback;
  const trimmed = src.trim();
  if (!trimmed) return fallback;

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

  if (withLeadingSlash === "/images/products/seragam-sd.png") {
    return "/images/products/terbaru-seragam-sd.png";
  }

  return withLeadingSlash;
}
