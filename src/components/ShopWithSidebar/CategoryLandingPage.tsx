import React from "react";
import type { Metadata } from "next";
import ShopWithSidebar from "@/components/ShopWithSidebar";
import { supabase } from "@/lib/supabase";
import { domain } from "@/lib/seo";
import { normalizeProduct } from "@/lib/product-format";
import { CATEGORY_LANDING_MAP } from "@/lib/category-landing";

export function buildCategoryMetadata(slug: string): Metadata {
  const config = CATEGORY_LANDING_MAP[slug];
  if (!config) return {};

  return {
    title: config.title,
    description: config.description,
    keywords: [config.keyword, config.categoryName, "grosir seragam sekolah", "seragam sekolah kodian"],
    openGraph: {
      title: config.title,
      description: config.description,
      url: `${domain}/${config.slug}`,
      type: "website",
    },
    alternates: {
      canonical: `${domain}/${config.slug}`,
    },
  };
}

export async function CategoryLandingPage({ slug }: { slug: string }) {
  const config = CATEGORY_LANDING_MAP[slug];

  const { data } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  const initialProducts = (data || [])
    .map((item: any) => normalizeProduct(item))
    .filter(Boolean);

  return (
    <React.Suspense fallback={null}>
      <ShopWithSidebar
        initialProducts={initialProducts}
        initialCategory={config?.categoryName}
        landingPage={config}
      />
    </React.Suspense>
  );
}
