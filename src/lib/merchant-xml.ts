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

export function mapGoogleProductCategory(title: string, category: string): string {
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

export function mapMerchantGender(gender: unknown): "male" | "female" | "unisex" {
  const g = String(gender || "").toLowerCase();
  if (g.includes("pria") || g.includes("laki") || g.includes("male") || g.includes("cowok")) {
    return "male";
  }
  if (g.includes("wanita") || g.includes("perempuan") || g.includes("female") || g.includes("cewek")) {
    return "female";
  }
  return "unisex";
}

export function mapMerchantAgeGroup(title: string, category: string): "kids" | "adult" {
  const hay = `${title} ${category}`.toLowerCase();
  if (hay.includes("sma") || hay.includes("penegak")) {
    return "adult";
  }
  return "kids";
}
