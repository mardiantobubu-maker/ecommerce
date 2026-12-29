import React from "react";
import Link from "next/link";
import BlogGrid from "@/components/BlogGrid";
import {
  domain,
  generateBreadcrumbSchema,
  generateCollectionPageSchema,
} from "@/lib/seo";
import { supabase } from "@/lib/supabase";

import { unstable_cache } from "next/cache";
import { Metadata } from "next";

export const revalidate = 60;

const BLOG_LIST_COLUMNS = "id, title, slug, category, date, views, img, created_at";
const CATEGORY_ORDER = [
  "Seragam SD",
  "Seragam SMP",
  "Seragam SMA",
  "Seragam Pramuka",
  "Seragam Batik",
  "Seragam Olahraga",
  "Aksesori",
];

const getCachedInitialBlogListing = unstable_cache(
  async () => {
    const [{ data: initialBlogs, count }, { data: catRows }] = await Promise.all([
      supabase
        .from("blogs")
        .select(BLOG_LIST_COLUMNS, { count: "exact" })
        .order("created_at", { ascending: false })
        .range(0, 5),
      supabase.from("blogs").select("category"),
    ]);

    const uniqueCategories = Array.from(
      new Set((catRows || []).map((b: any) => b.category).filter(Boolean))
    ) as string[];
    uniqueCategories.sort((a, b) => {
      const indexA = CATEGORY_ORDER.indexOf(a);
      const indexB = CATEGORY_ORDER.indexOf(b);
      if (indexA === -1 && indexB === -1) return a.localeCompare(b);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });

    return {
      initialBlogs: initialBlogs || [],
      initialTotalItems: count ?? (initialBlogs?.length || 0),
      initialTags: ["Semua", ...uniqueCategories],
    };
  },
  ["blogs-seragamsekolah-initial"],
  { revalidate: 60, tags: ["blogs"] }
);

export const metadata: Metadata = {
  title: "Blog Seragam Sekolah | Tips & Panduan Lengkap",
  description: "Temukan berbagai tips memilih, merawat, dan panduan lengkap seputar seragam sekolah berkualitas untuk SD, SMP, dan SMA.",
  alternates: {
    canonical: `${domain}/blogs/seragamsekolah`,
  },
};

const CATEGORY_LINKS = [
  { label: "Seragam SD", href: "/seragam-sd" },
  { label: "Seragam SMP", href: "/seragam-smp" },
  { label: "Seragam SMA", href: "/seragam-sma" },
  { label: "Seragam Pramuka", href: "/seragam-pramuka" },
  { label: "Aksesoris Sekolah", href: "/aksesoris" },
  { label: "Semua Katalog", href: "/seragamsekolah" },
];

const BlogSeragamSekolahPage = async () => {
  const { initialBlogs, initialTotalItems, initialTags } =
    await getCachedInitialBlogListing();

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Beranda", url: domain },
    { name: "Blog Seragam Sekolah", url: `${domain}/blogs/seragamsekolah` },
  ]);

  const collectionSchema = generateCollectionPageSchema({
    name: "Blog Seragam Sekolah | Tips & Panduan Lengkap",
    description:
      "Temukan berbagai tips memilih, merawat, dan panduan lengkap seputar seragam sekolah berkualitas untuk SD, SMP, dan SMA.",
    url: `${domain}/blogs/seragamsekolah`,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      <BlogGrid
        initialBlogs={initialBlogs}
        initialTotalItems={initialTotalItems}
        initialTags={initialTags}
      />
      <section className="bg-gray-1 border-t border-gray-3 py-10 lg:py-12">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <h2 className="text-lg sm:text-xl font-bold text-dark mb-4">
            Jelajahi Katalog Seragam Sekolah
          </h2>
          <div className="flex flex-wrap gap-3">
            {CATEGORY_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center px-4 py-2 rounded-md border border-gray-3 bg-white text-sm font-medium text-dark hover:border-blue hover:text-blue transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};

export default BlogSeragamSekolahPage;
