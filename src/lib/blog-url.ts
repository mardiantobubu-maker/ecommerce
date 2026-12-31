/** Normalize a raw blog slug or title into a lowercase, hyphen-separated slug. */
export function normalizeBlogSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Resolve the canonical blog slug used across routes, links, and sitemap entries. */
export function resolveCanonicalBlogSlug(
  dbSlug: unknown,
  fallbackSlug = ""
): string {
  if (typeof dbSlug === "string" && dbSlug.trim()) {
    const trimmed = dbSlug.trim();
    if (!trimmed.includes(" ") && !trimmed.includes("--")) {
      return trimmed;
    }
    const normalized = normalizeBlogSlug(trimmed);
    if (normalized) return normalized;
  }
  return normalizeBlogSlug(fallbackSlug) || fallbackSlug;
}
