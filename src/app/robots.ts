import { MetadataRoute } from 'next'
import { domain } from '@/lib/seo'

const disallowPaths = [
  '/api/',
  '/admin',
  '/seragamsekolah-admin',
  '/cart',
  '/checkout',
  '/my-account',
  '/transactions',
  '/wishlist',
  '/signin',
  '/reset-password',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: disallowPaths,
      },
      {
        userAgent: 'OAI-SearchBot',
        allow: '/',
        disallow: disallowPaths,
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: disallowPaths,
      },
      {
        userAgent: 'Google-Extended',
        allow: '/',
        disallow: disallowPaths,
      },
    ],
    sitemap: `${domain}/sitemap.xml`,
  }
}
