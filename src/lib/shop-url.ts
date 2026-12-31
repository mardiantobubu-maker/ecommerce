const DEFAULT_SHOP_PATH = "/seragamsekolah";

/** Resolve empty or legacy `/shop` links to the canonical catalog path. */
export function resolveShopLink(link?: string | null): string {
  const trimmed = link?.trim();
  if (!trimmed || trimmed === "/shop" || trimmed === "/shop/") {
    return DEFAULT_SHOP_PATH;
  }
  if (trimmed.startsWith("/shop?") || trimmed.startsWith("/shop#")) {
    return `${DEFAULT_SHOP_PATH}${trimmed.slice(5)}`;
  }
  return trimmed;
}
