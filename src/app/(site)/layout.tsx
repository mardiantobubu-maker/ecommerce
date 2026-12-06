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
            (function () {
              window.Tawk_API = window.Tawk_API || {};
              window.Tawk_LoadStart = new Date();

              var safeProbe = null;
              var bottomAnchor = null;
              var isApplying = false;
              var rafPending = false;

              function ensureProbes() {
                if (!document.body) return false;
                if (!safeProbe || !safeProbe.isConnected) {
                  safeProbe = document.createElement('div');
                  safeProbe.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;z-index:-1;';
                  document.body.appendChild(safeProbe);
                }
                if (!bottomAnchor || !bottomAnchor.isConnected) {
                  bottomAnchor = document.createElement('div');
                  bottomAnchor.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none;z-index:-1;';
                  document.body.appendChild(bottomAnchor);
                }
                return true;
              }

              function getSafeBottom() {
                if (!ensureProbes()) return 0;
                return Math.round(safeProbe.getBoundingClientRect().height || 0);
              }

              function getTargetOffsets() {
                var isCompact = typeof window !== 'undefined' && window.innerWidth < 1280;
                var safeBottom = getSafeBottom();
                var targetBottom = isCompact ? (154 + safeBottom) : 88;
                var targetRight = isCompact ? 14 : 20;

                if (ensureProbes()) {
                  var scrollBtn = document.querySelector('.scroll-to-top-btn');
                  if (scrollBtn) {
                    var btnRect = scrollBtn.getBoundingClientRect();
                    var anchorRect = bottomAnchor.getBoundingClientRect();
                    if (btnRect.height > 0 && anchorRect.bottom > 0) {
                      targetBottom = Math.max(targetBottom, Math.round(anchorRect.bottom - btnRect.top + 24));
                    }
                  }
                }

                return { bottom: targetBottom, right: targetRight, safeBottom: safeBottom, isCompact: isCompact };
              }

              var initial = getTargetOffsets();
              window.Tawk_API.customStyle = {
                zIndex: 10000,
                visibility: {
                  desktop: {
                    position: 'br',
                    xOffset: initial.isCompact ? 14 : 20,
                    yOffset: initial.isCompact ? (154 + initial.safeBottom) : 88
                  },
                  mobile: {
                    position: 'br',
                    xOffset: 14,
                    yOffset: 154 + initial.safeBottom
                  }
                }
              };

              function findMinWidgetIframe() {
                var container = document.querySelector('.widget-visible') || document.body;
                if (!container) return null;
                var iframes = container.querySelectorAll('iframe');
                for (var i = 0; i < iframes.length; i++) {
                  var el = iframes[i];
                  if (el.hasAttribute('srcdoc')) continue;
                  var w = parseFloat(el.getAttribute('width') || el.style.width || '0');
                  if (w >= 20 && w <= 180 && window.getComputedStyle(el).position === 'fixed') {
                    return el;
                  }
                }
                return null;
              }

              function syncTawkPosition() {
                if (isApplying) return;
                var iframe = findMinWidgetIframe();
                if (!iframe) return;
                var offsets = getTargetOffsets();
                var nextBottom = offsets.bottom + 'px';
                var nextRight = offsets.right + 'px';
                var curBottom = iframe.style.getPropertyValue('bottom');
                var curBottomPrio = iframe.style.getPropertyPriority('bottom');
                var curRight = iframe.style.getPropertyValue('right');
                var curRightPrio = iframe.style.getPropertyPriority('right');
                if (
                  curBottom !== nextBottom ||
                  curBottomPrio !== 'important' ||
                  curRight !== nextRight ||
                  curRightPrio !== 'important'
                ) {
                  isApplying = true;
                  try {
                    iframe.style.setProperty('bottom', nextBottom, 'important');
                    iframe.style.setProperty('right', nextRight, 'important');
                  } finally {
                    isApplying = false;
                  }
                }
              }

              function scheduleSync() {
                if (rafPending) return;
                rafPending = true;
                window.requestAnimationFrame(function () {
                  rafPending = false;
                  syncTawkPosition();
                });
              }

              var prevOnLoad = window.Tawk_API.onLoad;
              window.Tawk_API.onLoad = function () {
                if (typeof prevOnLoad === 'function') prevOnLoad();
                syncTawkPosition();
                setTimeout(syncTawkPosition, 300);
              };

              var containerObserver = null;
              function observeWidgetContainer() {
                var container = document.querySelector('.widget-visible');
                if (!container || container.dataset.tawkPosObserved === '1') return false;
                container.dataset.tawkPosObserved = '1';
                containerObserver = new MutationObserver(function () {
                  if (!isApplying) scheduleSync();
                });
                containerObserver.observe(container, {
                  childList: true,
                  subtree: true,
                  attributes: true,
                  attributeFilter: ['style']
                });
                syncTawkPosition();
                return true;
              }

              if (typeof window !== 'undefined' && typeof MutationObserver !== 'undefined') {
                if (!observeWidgetContainer() && document.body) {
                  var bodyObserver = new MutationObserver(function () {
                    if (observeWidgetContainer()) {
                      bodyObserver.disconnect();
                    } else if (findMinWidgetIframe()) {
                      scheduleSync();
                    }
                  });
                  bodyObserver.observe(document.body, { childList: true });
                }
                window.addEventListener('resize', scheduleSync, { passive: true });
                window.addEventListener('scroll', scheduleSync, { passive: true });
                window.addEventListener('scrolltotop-visibility', scheduleSync, { passive: true });
                if (window.visualViewport) {
                  window.visualViewport.addEventListener('resize', scheduleSync, { passive: true });
                }
              }

              var s1 = document.createElement('script');
              var s0 = document.getElementsByTagName('script')[0];
              s1.async = true;
              s1.src = 'https://embed.tawk.to/6b138781e2258aa1a44597bf/1k924ikr9';
              s1.charset = 'UTF-8';
              s1.setAttribute('crossorigin', '*');
              s0.parentNode.insertBefore(s1, s0);
            })();
          `}
        </Script>
        <ClientLayoutWrapper initialCategories={categories || []}>{children}</ClientLayoutWrapper>
        <SpeedInsights />
      </body>
    </html>
  );
}
