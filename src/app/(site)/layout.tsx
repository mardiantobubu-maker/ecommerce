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
    default: "Grosir Seragam Sekolah SD SMP SMA - Harga Pabrik | Seragam Grosir",
    template: "%s | Seragam Grosir",
  },
  description: "Supplier seragam sekolah tangan pertama terlengkap. Sedia grosir seragam sekolah SD, SMP, SMA kualitas premium harga pabrik. Konveksi terpercaya untuk pesanan sekolah & yayasan ke seluruh Indonesia.",
  keywords: [
    "Grosir seragam sekolah SD SMP SMA",
    "Supplier seragam sekolah tangan pertama",
    "Konveksi seragam sekolah harga pabrik",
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
    title: "Grosir Seragam Sekolah Kualitas Premium | Seragam Grosir",
    description: "Koleksi seragam sekolah premium SD, SMP, SMA dengan harga grosir terbaik. Bahan nyaman, warna tidak pudar, dan ukuran lengkap.",
    siteName: "Seragam Grosir",
    images: [
      {
        url: "/images/hero/seragam-sekolah-kualitas-terbaik.png",
        alt: "Grosir Seragam Sekolah SD SMP SMA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Seragam Sekolah Kualitas Premium - Grosir Terpercaya",
    description: "Seragam sekolah kualitas terbaik dengan pengiriman cepat ke seluruh Indonesia. Pesan sekarang untuk harga promo!",
  },
  other: {
    "google": "notranslate",
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

import { SpeedInsights } from "@vercel/speed-insights/next";
import { supabase } from "@/lib/supabase";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fetch categories on the server to pass down to client components
  const { data: categories } = await supabase
    .from('categories')
    .select('*')
    .order('name', { ascending: true });

  return (
    <html lang="id" translate="no" suppressHydrationWarning={true} className={`${euclid.variable}`}>
      <head>
        <link rel="preconnect" href="https://nrunbiazgozefdxixxib.supabase.co" />
        <link rel="dns-prefetch" href="https://nrunbiazgozefdxixxib.supabase.co" />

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
          strategy="afterInteractive"
        />
        <Script
          async
          src="https://www.googletagmanager.com/gtm.js?id=GTM-WQXZKNMG"
          strategy="afterInteractive"
        />
        <Script id="tawk-to" strategy="afterInteractive">
          {`
            window.Tawk_API = window.Tawk_API || {};
            window.Tawk_LoadStart = new Date();
            var isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 1280;
            var safeBottom = 0;
            try {
              if (document.body) {
                var probe = document.createElement('div');
                probe.style.cssText = 'position:fixed;bottom:0;left:0;width:0;height:0;padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;';
                document.body.appendChild(probe);
                safeBottom = Math.round(parseFloat(window.getComputedStyle(probe).paddingBottom) || 0);
                document.body.removeChild(probe);
              }
            } catch (e) {}
            var mobileYOffset = 148 + safeBottom;
            window.Tawk_API.customStyle = {
              zIndex: 10000,
              visibility: {
                desktop: {
                  position: 'br',
                  xOffset: isCompactViewport ? 14 : 20,
                  yOffset: isCompactViewport ? mobileYOffset : 80
                },
                mobile: {
                  position: 'br',
                  xOffset: 14,
                  yOffset: mobileYOffset
                }
              }
            };
            (function(){
              var s1=document.createElement("script"),s0=document.getElementsByTagName("script")[0];
              s1.async=true;
              s1.src='https://embed.tawk.to/6b138781e2258aa1a44597bf/1k924ikr9';
              s1.charset='UTF-8';
              s1.setAttribute('crossorigin','*');
              s0.parentNode.insertBefore(s1,s0);
            })();
          `}
        </Script>
        <ClientLayoutWrapper initialCategories={categories || []}>{children}</ClientLayoutWrapper>
        <SpeedInsights />
      </body>
    </html>
  );
}
