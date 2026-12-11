/** Convert a product title into a clean, lowercase, URL-safe slug. */
export function slugifyProductTitle(title?: unknown): string {
  if (typeof title !== "string") return "";

  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Build the canonical relative path for a product detail page: /seragamsekolah-details/<slug>?id=<id>. */
export function getProductPath(
  id?: number | string | null,
  title?: string | null,
  hash?: string
): string {
  const slug = slugifyProductTitle(title);
  const basePath = slug
    ? `/seragamsekolah-details/${slug}`
    : "/seragamsekolah-details";

  const idString =
    id !== undefined && id !== null ? String(id).trim() : "";
  const query = idString ? `?id=${encodeURIComponent(idString)}` : "";
  const normalizedHash = hash
    ? hash.startsWith("#")
      ? hash
      : `#${hash}`
    : "";

  return `${basePath}${query}${normalizedHash}`;
}

/** Build the canonical absolute URL for a product detail page. */
export function getProductAbsoluteUrl(
  domain: string,
  id?: number | string | null,
  title?: string | null,
  hash?: string
): string {
  const cleanDomain = domain.replace(/\/+$/, "");
  return `${cleanDomain}${getProductPath(id, title, hash)}`;
}
