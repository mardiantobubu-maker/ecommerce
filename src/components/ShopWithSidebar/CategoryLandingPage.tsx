import React from "react";
import type { Metadata } from "next";
import ShopWithSidebar from "@/components/ShopWithSidebar";
import { supabase } from "@/lib/supabase";
import { domain, generateBreadcrumbSchema, generateCollectionPageSchema } from "@/lib/seo";
import { normalizeProduct } from "@/lib/product-format";
import { CATEGORY_LANDING_MAP } from "@/lib/category-landing";

export function buildCategoryMetadata(slug: string): Metadata {
  const config = CATEGORY_LANDING_MAP[slug];
  if (!config) return {};

  const mergedKeywords = Array.from(
    new Set([
      ...(config.keywords || []),
      config.keyword,
      config.categoryName,
      "seragam sekolah",
      "grosir sekolah",
      "grosir seragam sekolah",
      "seragam sekolah kodian",
    ])
  );

  return {
    title: config.title,
    description: config.description,
    keywords: mergedKeywords,
    openGraph: {
      title: config.title,
      description: config.description,
      url: `${domain}/${config.slug}`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: config.title,
      description: config.description,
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

  const breadcrumbSchema = config
    ? generateBreadcrumbSchema([
        { name: "Beranda", url: domain },
        { name: "Seragam Sekolah", url: `${domain}/seragamsekolah` },
        { name: config.categoryName, url: `${domain}/${config.slug}` },
      ])
    : null;

  const collectionSchema = config
    ? generateCollectionPageSchema({
        name: config.h1,
        description: config.description,
        url: `${domain}/${config.slug}`,
      })
    : null;

  return (
    <>
      {breadcrumbSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />
      )}
      {collectionSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
        />
      )}
      <React.Suspense fallback={null}>
        <ShopWithSidebar
          initialProducts={initialProducts}
          initialCategory={config?.categoryName}
          landingPage={config}
        />
      </React.Suspense>
    </>
  );
}
