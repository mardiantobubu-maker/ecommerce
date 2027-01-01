import { MetadataRoute } from 'next'
import { domain } from '@/lib/seo'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: 'OAI-SearchBot',
      allow: '/',
      disallow: [
        '/api/',
        '/admin/',
        '/seragamsekolah-admin/',
        '/cart/',
        '/checkout/',
        '/my-account/',
        '/transactions/',
        '/wishlist/',
        '/signin/',
        '/reset-password/',
      ],
    },
    sitemap: `${domain}/sitemap.xml`,
  }
}
