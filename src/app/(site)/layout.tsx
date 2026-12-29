import { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "../css/style.css";
import ClientLayoutWrapper from "@/components/Common/ClientLayoutWrapper";
import { domain } from "@/lib/seo";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const euclid = localFont({
  src: [
    {
      path: "../fonts/EuclidCircularA-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/EuclidCircularA-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-euclid-circular-a",
  display: "optional",
});

export const metadata: Metadata = {
  metadataBase: new URL(domain),
  title: {
    default: "Seragam Sekolah SD SMP SMA - Harga Pabrik | Seragam Grosir",
    template: "%s | Seragam Grosir",
  },
  description: "Pusat grosir seragam sekolah SD, SMP, SMA langsung konveksi harga pabrik. Bahan premium, ukuran lengkap, dan harga kodian terbaik ke seluruh Indonesia.",
  keywords: [
    "seragam sekolah",
    "grosir sekolah",
    "grosir sekolah sd",
    "grosir sekolah smp",
    "grosir sekolah sma",
    "seragam sekolah sd smp sma",
    "grosir seragam sekolah SD SMP SMA",
    "grosir seragam sekolah sd",
    "grosir seragam sekolah smp",
    "grosir seragam sekolah sma",
    "supplier seragam sekolah tangan pertama",
    "konveksi seragam sekolah harga pabrik",
    "seragam sekolah kualitas premium",
    "grosir seragam sekolah murah",
    "toko seragam sekolah terdekat",
    "seragam sd smp sma",
    "konveksi seragam sekolah terpercaya",
    "seragam sd grosir",
    "seragam smp grosir",
    "seragam sma grosir",
  ],
  authors: [{ name: "Seragam Grosir" }],
  creator: "Seragam Grosir",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: domain,
    title: "Grosir Sekolah SD SMP SMA - Harga Pabrik | Seragam Grosir",
    description: "Pusat grosir sekolah SD, grosir sekolah SMP, dan grosir sekolah SMA dengan harga kodian langsung konveksi. Bahan nyaman, warna tidak pudar, ukuran lengkap.",
    siteName: "Seragam Grosir",
    images: [
      {
        url: "/images/hero/og-seragam-sekolah.webp",
        width: 1200,
        height: 630,
        alt: "Seragam Sekolah & Grosir Sekolah SD SMP SMA - Seragam Grosir",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Grosir Sekolah SD SMP SMA - Kualitas Premium & Harga Pabrik",
    description: "Grosir sekolah SD, SMP, dan SMA kualitas terbaik langsung konveksi dengan pengiriman cepat ke seluruh Indonesia.",
    images: ["/images/hero/og-seragam-sekolah.webp"],
  },
  other: {
    "google": "notranslate",
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

import { SpeedInsights } from "@vercel/speed-insights/next";
import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";

const getCachedCategories = unstable_cache(
  async () => {
    const { data } = await supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true });
    return data || [];
  },
  ["layout-categories"],
  { revalidate: 3600, tags: ["categories"] }
);

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fetch cached categories on the server to pass down to client components
  const categories = await getCachedCategories();

  return (
    <html lang="id" translate="no" suppressHydrationWarning={true} className={`${euclid.variable}`}>
      <head>
        <link rel="preconnect" href="https://sekolah.seragamgrosir.com" />
        <link rel="dns-prefetch" href="https://sekolah.seragamgrosir.com" />

      </head>

      <body suppressHydrationWarning={true} className="font-euclid-circular-a w-full">
        <Script id="gtag-init" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('consent', 'default', {
              'ad_storage': 'denied',
              'ad_user_data': 'denied',
              'ad_personalization': 'denied',
              'analytics_storage': 'denied'
            });
            gtag('js', new Date());
          `}
        </Script>
        <Script
          async
          src="https://www.googletagmanager.com/gtm.js?id=GTM-MVXKGZ6D"
          strategy="lazyOnload"
        />
        <Script
          async
          src="https://www.googletagmanager.com/gtm.js?id=GTM-WQXZKNMG"
          strategy="lazyOnload"
        />
        <Script id="tawk-to-init" strategy="beforeInteractive">
          {`
            window.Tawk_API = window.Tawk_API || {};
            window.Tawk_LoadStart = window.Tawk_LoadStart || new Date();
            (function () {
              var isCompact = typeof window !== 'undefined' && window.innerWidth < 1280;
              window.Tawk_API.customStyle = window.Tawk_API.customStyle || {
                zIndex: 10000,
                visibility: {
                  desktop: {
                    position: 'br',
                    xOffset: isCompact ? 14 : 20,
                    yOffset: isCompact ? 154 : 88
                  },
                  mobile: {
                    position: 'br',
                    xOffset: 14,
                    yOffset: 154
                  }
                }
              };
              var prevBeforeLoad = window.Tawk_API.onBeforeLoad;
              window.Tawk_API.onBeforeLoad = function () {
                if (typeof prevBeforeLoad === 'function') prevBeforeLoad();
                try {
                  if (window.location.pathname !== '/' && window.Tawk_API.hideWidget) {
                    window.Tawk_API.hideWidget();
                  }
                } catch (e) {}
              };
              var prevOnLoad = window.Tawk_API.onLoad;
              window.Tawk_API.onLoad = function () {
                if (typeof prevOnLoad === 'function') prevOnLoad();
                try {
                  if (window.location.pathname !== '/') {
                    if (window.Tawk_API.isChatMaximized && window.Tawk_API.isChatMaximized()) {
                      window.Tawk_API.minimize && window.Tawk_API.minimize();
                    }
                    window.Tawk_API.hideWidget && window.Tawk_API.hideWidget();
                  } else if (window.Tawk_API.showWidget) {
                    window.Tawk_API.showWidget();
                  }
                } catch (e) {}
              };
            })();
          `}
        </Script>
        <Script
          id="tawk-to-embed"
          src="https://embed.tawk.to/6b138781e2258aa1a44597bf/1k924ikr9"
          strategy="lazyOnload"
          crossOrigin="anonymous"
        />
        <ClientLayoutWrapper initialCategories={categories || []}>{children}</ClientLayoutWrapper>
        <SpeedInsights />
      </body>
    </html>
  );
}
