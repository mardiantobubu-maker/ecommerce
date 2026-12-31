const nextConfig = {
  compress: true,
  experimental: {
    inlineCss: true,
    optimizePackageImports: [
      'swiper', 
      '@supabase/supabase-js', 
      'react-hot-toast',
      '@reduxjs/toolkit',
      'next-auth'
    ],
  },
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    qualities: [70, 75, 80, 90],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "sekolah.seragamgrosir.com" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      { protocol: "https", hostname: "seragamgrosir.com" },
      { protocol: "https", hostname: "www.seragamgrosir.com" },
      { protocol: "https", hostname: "down-id.img.susercontent.com" },
      { protocol: "https", hostname: "p16-images-sign-sg.tokopedia-static.net" },
      { protocol: "https", hostname: "*.tokopedia-static.net" },
      { protocol: "https", hostname: "www.static-src.com" },
      { protocol: "https", hostname: "siplah.blibli.com" },
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  async redirects() {
    return [
      {
        source: '/shop',
        has: [{ type: 'host', value: 'www.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/seragamsekolah',
        permanent: true,
      },
      {
        source: '/shop-with-sidebar',
        has: [{ type: 'host', value: 'www.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/seragamsekolah',
        permanent: true,
      },
      {
        source: '/blogs/blog-grid',
        has: [{ type: 'host', value: 'www.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/blogs/seragamsekolah',
        permanent: true,
      },
      {
        source: '/shop',
        has: [{ type: 'host', value: 'sekolah.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/seragamsekolah',
        permanent: true,
      },
      {
        source: '/shop-with-sidebar',
        has: [{ type: 'host', value: 'sekolah.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/seragamsekolah',
        permanent: true,
      },
      {
        source: '/blogs/blog-grid',
        has: [{ type: 'host', value: 'sekolah.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/blogs/seragamsekolah',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/:path*',
        permanent: true,
      },
      {
        source: '/:path((?!storage/v1/object/public(?:/|$)).*)',
        has: [{ type: 'host', value: 'sekolah.seragamgrosir.com' }],
        destination: 'https://seragamgrosir.com/:path',
        permanent: true,
      },
      {
        source: '/shop',
        destination: '/seragamsekolah',
        permanent: true,
      },
      {
        source: '/shop-with-sidebar',
        destination: '/seragamsekolah',
        permanent: true,
      },
      {
        source: '/blogs/blog-grid',
        destination: '/blogs/seragamsekolah',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/storage/v1/object/public/:path*',
        destination: 'https://nrunbiazgozefdxixxib.supabase.co/storage/v1/object/public/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
