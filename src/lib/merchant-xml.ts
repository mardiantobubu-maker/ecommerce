import { domain } from "@/lib/seo";

/** Escape special characters for safe XML text/element interpolation. */
export function escapeXml(value: unknown): string {
  const str = String(value ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Convert relative site asset paths into absolute URLs anchored at the configured domain. */
export function toAbsoluteSiteUrl(url: unknown): string {
  if (typeof url !== "string" || !url.trim()) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `${domain}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}
