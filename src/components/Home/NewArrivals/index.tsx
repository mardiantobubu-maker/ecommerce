"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import ProductItem from "@/components/Common/ProductItem";
import ProductSkeleton from "@/components/Common/ProductSkeleton";
import { matchesProductCategory } from "@/lib/category-landing";
import { normalizeProduct } from "@/lib/product-format";
import { supabase } from "@/lib/supabase";
import { Product } from "@/types/product";
import Link from "next/link";

type ProductTabKey =
  | "terbaru"
  | "terlaris"
  | "sd"
  | "smp"
  | "sma"
  | "pramuka"
  | "batik"
  | "olahraga"
  | "aksesoris";

interface HomeProductTab {
  key: ProductTabKey;
  label: string;
  subtitle: string;
  heading: string;
  href: string;
  categoryTarget?: string;
}

const HOME_PRODUCT_TABS: HomeProductTab[] = [
  {
    key: "terbaru",
    label: "Produk Baru",
    subtitle: "Minggu Ini",
    heading: "Produk Baru",
    href: "/seragamsekolah",
  },
  {
    key: "terlaris",
    label: "Produk Terlaris",
    subtitle: "Favorit Pembeli",
    heading: "Produk Terlaris",
    href: "/seragamsekolah",
  },
  {
    key: "sd",
    label: "Seragam SD",
    subtitle: "Kategori Pilihan",
    heading: "Seragam SD",
    href: "/seragam-sd",
    categoryTarget: "Seragam SD",
  },
  {
    key: "smp",
    label: "Seragam SMP",
    subtitle: "Kategori Pilihan",
    heading: "Seragam SMP",
    href: "/seragam-smp",
    categoryTarget: "Seragam SMP",
  },
  {
    key: "sma",
    label: "Seragam SMA",
    subtitle: "Kategori Pilihan",
    heading: "Seragam SMA",
    href: "/seragam-sma",
    categoryTarget: "Seragam SMA",
  },
  {
    key: "pramuka",
    label: "Seragam Pramuka",
    subtitle: "Kategori Pilihan",
    heading: "Seragam Pramuka",
    href: "/seragam-pramuka",
    categoryTarget: "Seragam Pramuka",
  },
  {
    key: "batik",
    label: "Seragam Batik",
    subtitle: "Kategori Pilihan",
    heading: "Seragam Batik",
    href: "/seragam-batik",
    categoryTarget: "Seragam Batik",
  },
  {
    key: "olahraga",
    label: "Seragam Olahraga",
    subtitle: "Kategori Pilihan",
    heading: "Seragam Olahraga",
    href: "/seragamsekolah?search=Seragam-Olahraga",
    categoryTarget: "Seragam Olahraga",
  },
  {
    key: "aksesoris",
    label: "Aksesoris",
    subtitle: "Perlengkapan Sekolah",
    heading: "Aksesoris",
    href: "/aksesoris",
    categoryTarget: "Aksesoris",
  },
];

const HOME_GRID_LIMIT = 8;

function fillUpToLimit(
  primary: Product[],
  fallback: Product[],
  limit = HOME_GRID_LIMIT
): Product[] {
  const result: Product[] = [];
  const seenIds = new Set<string | number>();

  for (const item of [...primary, ...fallback]) {
    if (result.length >= limit) break;
    const id = item?.id;
    if (id !== undefined && id !== null) {
      if (seenIds.has(id)) continue;
      seenIds.add(id);
    }
    result.push(item);
  }

  return result;
}

interface NewArrivalProps {
  initialNewArrivals?: Product[];
  initialBestSellers?: Product[];
  initialCatalogProducts?: Product[];
}

const NewArrival = ({
  initialNewArrivals,
  initialBestSellers,
  initialCatalogProducts,
}: NewArrivalProps) => {
  const [activeTab, setActiveTab] = useState<ProductTabKey>("terbaru");
  const [newArrivals, setNewArrivals] = useState<Product[]>(initialNewArrivals || []);
  const [bestSellers, setBestSellers] = useState<Product[]>(initialBestSellers || []);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(
    initialCatalogProducts || []
  );
  const [loading, setLoading] = useState(
    !initialNewArrivals || initialNewArrivals.length === 0
  );

  const sectionRef = useRef<HTMLElement>(null);
  const stickySentinelRef = useRef<HTMLDivElement>(null);
  const gridHeaderRef = useRef<HTMLDivElement>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [isSticky, setIsSticky] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const dragState = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: 0,
  });

  useEffect(() => {
    const hasInitialData =
      initialNewArrivals &&
      initialNewArrivals.length > 0 &&
      initialCatalogProducts &&
      initialCatalogProducts.length > 0;

    // Skip redundant client-side fetch & realtime channel when SSR already provided products
    if (hasInitialData) return;

    let isMounted = true;

    const fetchProductsSafe = async () => {
      const { data } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(120);

      if (!isMounted) return;

      if (data) {
        const mapped = data.map(normalizeProduct).filter(Boolean) as Product[];
        setCatalogProducts(mapped);
        setNewArrivals(mapped.filter((p: any) => p.is_new).slice(0, HOME_GRID_LIMIT));
        setBestSellers(
          [...mapped]
            .filter((p: any) => p.is_best)
            .sort((a: any, b: any) => (b.rating || 0) - (a.rating || 0))
            .slice(0, HOME_GRID_LIMIT)
        );
      }
      setLoading(false);
    };

    fetchProductsSafe();

    const channel = supabase
      .channel("new-arrivals-products-realtime-v2")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          if (isMounted) fetchProductsSafe();
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [initialCatalogProducts, initialNewArrivals]);

  const visibleTabs = useMemo(() => {
    if (catalogProducts.length === 0) return HOME_PRODUCT_TABS;
    return HOME_PRODUCT_TABS.filter((tab) => {
      if (!tab.categoryTarget) return true;
      return catalogProducts.some((item: any) =>
        matchesProductCategory(item.category, tab.categoryTarget!)
      );
    });
  }, [catalogProducts]);

  const activeTabConfig = useMemo(
    () =>
      visibleTabs.find((tab) => tab.key === activeTab) ||
      visibleTabs[0] ||
      HOME_PRODUCT_TABS[0],
    [activeTab, visibleTabs]
  );

  const displayedProducts = useMemo(() => {
    if (activeTab === "terbaru") {
      return fillUpToLimit(newArrivals, catalogProducts, HOME_GRID_LIMIT);
    }

    if (activeTab === "terlaris") {
      const topCatalog = [...catalogProducts].sort(
        (a: any, b: any) =>
          (b.rating || 0) - (a.rating || 0) ||
          (b.reviews || 0) - (a.reviews || 0)
      );
      const primaryBest =
        bestSellers.length > 0
          ? bestSellers
          : topCatalog.filter((p: any) => p.is_best);
      return fillUpToLimit(primaryBest, topCatalog, HOME_GRID_LIMIT);
    }

    if (activeTabConfig.categoryTarget) {
      return catalogProducts
        .filter((item: any) =>
          matchesProductCategory(item.category, activeTabConfig.categoryTarget!)
        )
        .slice(0, HOME_GRID_LIMIT);
    }

    return fillUpToLimit(newArrivals, catalogProducts, HOME_GRID_LIMIT);
  }, [activeTab, activeTabConfig, bestSellers, catalogProducts, newArrivals]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tabsContainerRef.current;
    if (!el) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX,
      scrollLeft: el.scrollLeft,
      moved: 0,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tabsContainerRef.current;
    if (!el || !dragState.current.isDown) return;
    const dx = e.pageX - dragState.current.startX;
    dragState.current.moved = Math.max(dragState.current.moved, Math.abs(dx));
    el.scrollLeft = dragState.current.scrollLeft - dx;
  };

  const handleMouseUp = () => {
    dragState.current.isDown = false;
    // Clear drag flag after the browser's click event phase so keyboard activation stays unaffected
    setTimeout(() => {
      dragState.current.moved = 0;
    }, 0);
  };

  const handleMouseLeave = () => {
    dragState.current.isDown = false;
    dragState.current.moved = 0;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved > 5) {
      e.preventDefault();
      e.stopPropagation();
      dragState.current.moved = 0;
    }
  };

  useEffect(() => {
    const updateStickyMetrics = () => {
      const headerEl = document.querySelector("header");
      const nextHeaderHeight = headerEl
        ? Math.round(headerEl.getBoundingClientRect().height)
        : 0;
      setHeaderHeight((prev) =>
        prev === nextHeaderHeight ? prev : nextHeaderHeight
      );

      const sentinel = stickySentinelRef.current;
      const section = sectionRef.current;
      if (!sentinel || !section) return;

      const sentinelTop = sentinel.getBoundingClientRect().top;
      const sectionBottom = section.getBoundingClientRect().bottom;
      const pinned =
        sentinelTop <= nextHeaderHeight + 1 &&
        sectionBottom > nextHeaderHeight + 72;

      setIsSticky((prev) => (prev === pinned ? prev : pinned));
    };

    updateStickyMetrics();

    const headerEl = document.querySelector("header");
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && headerEl
        ? new ResizeObserver(() => updateStickyMetrics())
        : null;

    if (resizeObserver && headerEl) {
      resizeObserver.observe(headerEl);
    }

    window.addEventListener("scroll", updateStickyMetrics, { passive: true });
    window.addEventListener("resize", updateStickyMetrics, { passive: true });

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", updateStickyMetrics);
      window.removeEventListener("resize", updateStickyMetrics);
    };
  }, []);

  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;

    const updateScrollShadows = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      setCanScrollLeft(scrollLeft > 4);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
    };

    updateScrollShadows();
    el.addEventListener("scroll", updateScrollShadows, { passive: true });
    window.addEventListener("resize", updateScrollShadows, { passive: true });

    return () => {
      el.removeEventListener("scroll", updateScrollShadows);
      window.removeEventListener("resize", updateScrollShadows);
    };
  }, [visibleTabs]);

  const handleTabClick = (
    tabKey: ProductTabKey,
    buttonEl: HTMLButtonElement
  ) => {
    setActiveTab(tabKey);
    buttonEl.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });

    // If the user switched tabs while the bar is sticky and scrolled past the header,
    // gently bring the product heading & top row back into view below the sticky bar.
    if (isSticky && gridHeaderRef.current) {
      const stickyBarHeight = 64;
      const rect = gridHeaderRef.current.getBoundingClientRect();
      const targetOffset = headerHeight + stickyBarHeight + 12;
      if (rect.top < targetOffset) {
        const scrollTop = window.scrollY + rect.top - targetOffset;
        window.scrollTo({ top: Math.max(0, scrollTop), behavior: "smooth" });
      }
    }
  };

  return (
    <section ref={sectionRef} className="mt-0 pt-4 lg:pt-15">
      <div
        ref={stickySentinelRef}
        className="h-px w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Sticky frosted-glass product filter tabs */}
      <div
        style={{ top: `${headerHeight}px` }}
        className={`sticky z-[40] w-full transition-all duration-300 ease-out ${
          isSticky
            ? "bg-white/85 backdrop-blur-xl supports-[backdrop-filter]:bg-white/75 border-b border-gray-3/60 shadow-[0_12px_30px_-12px_rgba(28,39,76,0.16)] py-2.5 sm:py-3 mb-5"
            : "bg-transparent border-b border-transparent py-0 mb-6"
        }`}
      >
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0 relative">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-4 sm:left-8 xl:left-6 2xl:left-0 top-0 bottom-0.5 w-8 z-10 bg-gradient-to-r from-white/95 via-white/60 to-transparent transition-opacity duration-300 ${
              canScrollLeft ? "opacity-100" : "opacity-0"
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute right-4 sm:right-8 xl:right-6 2xl:right-0 top-0 bottom-0.5 w-8 z-10 bg-gradient-to-l from-white/95 via-white/60 to-transparent transition-opacity duration-300 ${
              canScrollRight ? "opacity-100" : "opacity-0"
            }`}
          />

          <div
            ref={tabsContainerRef}
            role="tablist"
            aria-label="Filter kategori produk beranda"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onClickCapture={handleClickCapture}
            className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-0.5 select-none cursor-grab active:cursor-grabbing touch-pan-x"
          >
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={(e) => handleTabClick(tab.key, e.currentTarget)}
                  className={`shrink-0 whitespace-nowrap px-5 py-2.5 rounded-full border text-sm font-medium transition-all duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue/40 ${
                    isActive
                      ? "bg-blue text-white border-blue shadow-[0_6px_16px_-4px_rgba(60,80,224,0.45)]"
                      : isSticky
                        ? "bg-white/95 text-dark border-gray-3/80 hover:border-blue hover:text-blue hover:shadow-sm"
                        : "bg-white text-dark border-gray-3 hover:border-blue hover:text-blue"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
        <div
          ref={gridHeaderRef}
          className="mb-7 flex items-center justify-between gap-4"
        >
          <div>
            <span className="flex items-center gap-2.5 font-medium text-dark mb-1.5">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3.11826 15.4622C4.11794 16.6668 5.97853 16.6668 9.69971 16.6668H10.3007C14.0219 16.6668 15.8825 16.6668 16.8821 15.4622M3.11826 15.4622C2.11857 14.2577 2.46146 12.429 3.14723 8.77153C3.63491 6.17055 3.87875 4.87006 4.8045 4.10175M3.11826 15.4622C3.11826 15.4622 3.11826 15.4622 3.11826 15.4622ZM16.8821 15.4622C17.8818 14.2577 17.5389 12.429 16.8532 8.77153C16.3655 6.17055 16.1216 4.87006 15.1959 4.10175M16.8821 15.4622C16.8821 15.4622 16.8821 15.4622 16.8821 15.4622ZM15.1959 4.10175C14.2701 3.33345 12.947 3.33345 10.3007 3.33345H9.69971C7.0534 3.33345 5.73025 3.33345 4.8045 4.10175M15.1959 4.10175C15.1959 4.10175 15.1959 4.10175 15.1959 4.10175ZM4.8045 4.10175C4.8045 4.10175 4.8045 4.10175 4.8045 4.10175Z" stroke="#3C50E0" strokeWidth="1.5" />
                <path d="M7.64258 6.66678C7.98578 7.63778 8.91181 8.33345 10.0003 8.33345C11.0888 8.33345 12.0149 7.63778 12.3581 6.66678" stroke="#3C50E0" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              {activeTabConfig.subtitle}
            </span>
            <h2 className="font-semibold text-xl xl:text-heading-5 text-dark">
              {activeTabConfig.heading}
            </h2>
          </div>
          <Link
            href={activeTabConfig.href}
            className="inline-flex font-medium text-custom-sm py-2.5 px-7 rounded-md border-gray-3 border bg-gray-1 text-dark ease-out duration-200 hover:bg-blue hover:text-white hover:border-blue whitespace-nowrap shrink-0"
          >
            Lihat Semua
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 xl:gap-7">
          {loading ? (
            Array(HOME_GRID_LIMIT).fill(0).map((_, i) => (
              <div key={i}>
                <ProductSkeleton />
              </div>
            ))
          ) : displayedProducts.length > 0 ? (
            displayedProducts.map((item, key) => (
              <div key={item.id ?? key}>
                <ProductItem item={item} priority={key < 2} />
              </div>
            ))
          ) : (
            <div className="col-span-full text-center py-10">Produk sedang disiapkan...</div>
          )}
        </div>
      </div>
    </section>
  );
};

export default NewArrival;
