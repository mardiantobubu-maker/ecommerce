import BlogDetails from "@/components/BlogDetails";
import React from "react";
import { supabase } from "@/lib/supabase";
import { notFound } from "next/navigation";
import { domain } from "@/lib/seo";

async function findBlog(slug: string, columns: string): Promise<any | null> {
  // Try exact match first
  const { data } = await supabase
    .from('blogs')
    .select(columns)
    .eq('slug', slug)
    .maybeSingle();
  if (data) return data;

  // Fallback: try matching slug with spaces (hyphens → spaces)
  const decoded = decodeURIComponent(slug);
  const slugWithSpaces = decoded.replace(/-/g, ' ');
  const { data: fallback } = await supabase
    .from('blogs')
    .select(columns)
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
      .select(columns)
      .eq('slug', normalized)
      .maybeSingle();
    if (norm) return norm;
  }

  // Fallback 3: fuzzy match using ilike (handles commas, special chars stripped from URL)
  const pattern = decoded.replace(/-/g, '%');
  const { data: fuzzy } = await supabase
    .from('blogs')
    .select(columns)
    .ilike('slug', `%${pattern}%`)
    .maybeSingle();
  return fuzzy;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  
  const blog = await findBlog(slug, 'title, img, content');

  if (!blog) return { title: "Blog Not Found" };

  const cleanDesc = blog.content
    ? blog.content.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 155)
    : `Baca selengkapnya mengenai ${blog.title} hanya di Toko Seragam Sekolah.`;

  return {
    title: blog.title,
    description: cleanDesc,
    openGraph: {
      type: "article",
      title: blog.title,
      description: cleanDesc,
      url: `${domain}/blogs/${slug}`,
      ...(blog.img ? { images: [blog.img] } : {}),
    },
    alternates: {
      canonical: `${domain}/blogs/${slug}`,
    },
  };
}

const BlogDetailsPage = async ({ params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;

  const blog = await findBlog(slug, '*');

  if (!blog) {
    notFound();
  }

  // Map Supabase fields to BlogItem type if necessary
  const formattedBlog = {
    ...blog,
    img: blog.img || "/images/blog/blog-01.jpg"
  };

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
    mainEntityOfPage: `${domain}/blogs/${slug}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <BlogDetails blog={formattedBlog} />
    </>
  );
};

export default BlogDetailsPage;
