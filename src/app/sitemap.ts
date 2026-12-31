import { MetadataRoute } from 'next'
import { supabase } from '@/lib/supabase'
import { domain } from '@/lib/seo'
import { getProductAbsoluteUrl } from '@/lib/product-url'
import { resolveCanonicalBlogSlug } from '@/lib/blog-url'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ data: products }, { data: blogs }] = await Promise.all([
    supabase.from('products').select('id, title, created_at'),
    supabase.from('blogs').select('slug, created_at'),
  ])

  const productUrls: MetadataRoute.Sitemap = (products || []).map((product) => ({
    url: getProductAbsoluteUrl(domain, product.id, product.title),
    lastModified: product.created_at ? new Date(product.created_at) : new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }))

  const seenBlogSlugs = new Set<string>()
  const blogUrls: MetadataRoute.Sitemap = []
  for (const blog of blogs || []) {
    const canonicalSlug = resolveCanonicalBlogSlug(blog.slug)
    if (!canonicalSlug || canonicalSlug === 'seragamsekolah' || seenBlogSlugs.has(canonicalSlug)) {
      continue
    }
    seenBlogSlugs.add(canonicalSlug)
    blogUrls.push({
      url: `${domain}/blogs/${encodeURIComponent(canonicalSlug)}`,
      lastModified: blog.created_at ? new Date(blog.created_at) : new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    })
  }

  const staticRoutes = [
    { path: '', changeFrequency: 'daily' as const, priority: 1.0 },
    { path: '/seragamsekolah', changeFrequency: 'daily' as const, priority: 0.9 },
    { path: '/seragam-sd', changeFrequency: 'daily' as const, priority: 0.9 },
    { path: '/seragam-smp', changeFrequency: 'daily' as const, priority: 0.9 },
    { path: '/seragam-sma', changeFrequency: 'daily' as const, priority: 0.9 },
    { path: '/seragam-pramuka', changeFrequency: 'daily' as const, priority: 0.9 },
    { path: '/aksesoris', changeFrequency: 'daily' as const, priority: 0.9 },
    { path: '/blogs/seragamsekolah', changeFrequency: 'daily' as const, priority: 0.8 },
    { path: '/contact', changeFrequency: 'monthly' as const, priority: 0.6 },
    { path: '/faq', changeFrequency: 'monthly' as const, priority: 0.6 },
    { path: '/privacy-policy', changeFrequency: 'yearly' as const, priority: 0.4 },
    { path: '/refund-policy', changeFrequency: 'yearly' as const, priority: 0.4 },
    { path: '/terms-conditions', changeFrequency: 'yearly' as const, priority: 0.4 },
  ]

  const staticUrls: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${domain}${route.path}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  return [...staticUrls, ...productUrls, ...blogUrls]
}
