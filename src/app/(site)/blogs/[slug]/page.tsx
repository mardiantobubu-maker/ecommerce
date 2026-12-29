import BlogDetails from "@/components/BlogDetails";
import React, { cache } from "react";
import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { notFound, permanentRedirect } from "next/navigation";
import { domain, generateBreadcrumbSchema } from "@/lib/seo";

export const revalidate = 60;
export const dynamicParams = true;

const normalizeBlogSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

function resolveCanonicalBlogSlug(dbSlug: unknown, fallbackSlug: string): string {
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

async function findBlog(slug: string, columns: string): Promise<any | null> {
  const selectColumns =
    columns === "*" || columns.split(",").some((col) => col.trim() === "slug")
      ? columns
      : `slug, ${columns}`;

  // Try exact match first
  const { data } = await supabase
    .from('blogs')
    .select(selectColumns)
    .eq('slug', slug)
    .maybeSingle();
  if (data) return data;

  // Fallback: try matching slug with spaces (hyphens → spaces)
  const decoded = decodeURIComponent(slug);
  const slugWithSpaces = decoded.replace(/-/g, ' ');
  const { data: fallback } = await supabase
    .from('blogs')
    .select(selectColumns)
    .eq('slug', slugWithSpaces)
    .maybeSingle();
  if (fallback) return fallback;

  // Fallback 2: normalize slug (remove commas, collapse hyphens) then exact match
  const normalized = decoded
    .toLowerCase()
    .replace(/[,\.]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (normalized !== slug) {
    const { data: norm } = await supabase
      .from('blogs')
      .select(selectColumns)
      .eq('slug', normalized)
      .maybeSingle();
    if (norm) return norm;
  }

  // Fallback 3: fuzzy match using ilike (handles commas, special chars stripped from URL)
  const pattern = decoded.replace(/-/g, '%');
  const { data: fuzzy } = await supabase
    .from('blogs')
    .select(selectColumns)
    .ilike('slug', `%${pattern}%`)
    .maybeSingle();
  return fuzzy;
}

const getCachedBlog = unstable_cache(
  async (slug: string) => findBlog(slug, '*'),
  ["blog-by-slug"],
  { revalidate: 60, tags: ["blogs"] }
);

const getCachedRelatedBlogs = unstable_cache(
  async () => {
    const { data } = await supabase
      .from("blogs")
      .select("id, title, slug, category, date, views, img, created_at")
      .order("created_at", { ascending: false })
      .limit(12);
    return data || [];
  },
  ["blogs-related-list"],
  { revalidate: 60, tags: ["blogs"] }
);

const loadBlog = cache(async (slug: string) => getCachedBlog(slug));

export async function generateStaticParams() {
  try {
    const { data } = await supabase.from("blogs").select("slug");
    const uniqueSlugs = new Set<string>();

    for (const row of data || []) {
      const rawSlug = typeof row?.slug === "string" ? row.slug.trim() : "";
      if (!rawSlug || rawSlug === "seragamsekolah") continue;
      const canonical = resolveCanonicalBlogSlug(rawSlug, rawSlug);
      if (canonical && canonical !== "seragamsekolah") {
        uniqueSlugs.add(canonical);
      }
    }

    return Array.from(uniqueSlugs).map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function buildBlogMetaDescription(title: string, content?: string | null): string {
  const cleanTitle = String(title || "").replace(/\s+/g, " ").trim();
  const plainContent = content
    ? decodeHtmlEntities(content.replace(/<[^>]*>/g, " "))
        .replace(/\s+/g, " ")
        .trim()
    : "";

  const baseText = plainContent
    ? plainContent.toLowerCase().startsWith(cleanTitle.toLowerCase())
      ? plainContent
      : `${cleanTitle}. ${plainContent}`
    : `Baca selengkapnya mengenai ${cleanTitle} hanya di Seragam Grosir.`;

  if (baseText.length <= 155) return baseText;
  const sliced = baseText.slice(0, 152);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced;
  return `${boundary.replace(/[,;:\s-]+$/, "")}...`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  
  const blog = await loadBlog(slug);

  if (!blog) return { title: "Blog Not Found" };

  const canonicalSlug = resolveCanonicalBlogSlug(blog.slug, slug);
  const canonicalUrl = `${domain}/blogs/${encodeURIComponent(canonicalSlug)}`;

  const cleanDesc = buildBlogMetaDescription(blog.title, blog.content);

  return {
    title: blog.title,
    description: cleanDesc,
    openGraph: {
      type: "article",
      title: blog.title,
      description: cleanDesc,
      url: canonicalUrl,
      ...(blog.img ? { images: [blog.img] } : {}),
    },
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

const BlogDetailsPage = async ({ params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;

  const blog = await loadBlog(slug);

  if (!blog) {
    notFound();
  }

  const canonicalSlug = resolveCanonicalBlogSlug(blog.slug, slug);
  let decodedParamSlug = slug;
  try {
    decodedParamSlug = decodeURIComponent(slug);
  } catch {
    decodedParamSlug = slug;
  }

  if (decodedParamSlug !== canonicalSlug) {
    permanentRedirect(`/blogs/${encodeURIComponent(canonicalSlug)}`);
  }

  // Map Supabase fields to BlogItem type if necessary
  const formattedBlog = {
    ...blog,
    img: blog.img || "/images/blog/blog-01.jpg"
  };

  const canonicalUrl = `${domain}/blogs/${encodeURIComponent(canonicalSlug)}`;

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: blog.title,
    image: formattedBlog.img.startsWith("http") ? formattedBlog.img : `${domain}${formattedBlog.img}`,
    datePublished: blog.created_at || new Date().toISOString(),
    author: {
      "@type": "Organization",
      name: "Toko Seragam Sekolah",
    },
    publisher: {
      "@type": "Organization",
      name: "Toko Seragam Sekolah",
      logo: {
        "@type": "ImageObject",
        url: `${domain}/images/logo/logo.svg`,
      },
    },
    mainEntityOfPage: canonicalUrl,
  };

  const allRecentBlogs = await getCachedRelatedBlogs();
  const relatedBlogs = allRecentBlogs
    .filter((item: any) => String(item.id) !== String(blog.id))
    .slice(0, 3);

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Beranda", url: domain },
    { name: "Blog Seragam Sekolah", url: `${domain}/blogs/seragamsekolah` },
    { name: blog.title, url: canonicalUrl },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <BlogDetails blog={formattedBlog} relatedBlogs={relatedBlogs} />
    </>
  );
};

export default BlogDetailsPage;
