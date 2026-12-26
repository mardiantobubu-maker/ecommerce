"use client";
import React, { useState, useEffect } from "react";
import Breadcrumb from "../Common/Breadcrumb";
import CustomSelect from "./CustomSelect";
import CategoryDropdown from "./CategoryDropdown";
import GenderDropdown from "./GenderDropdown";
import SizeDropdown from "./SizeDropdown";
import ColorsDropdwon from "./ColorsDropdwon";
import PriceDropdown from "./PriceDropdown";
import shopData from "../Shop/shopData";
import SingleGridItem from "../Shop/SingleGridItem";
import SingleListItem from "../Shop/SingleListItem";
import ProductSkeleton from "../Common/ProductSkeleton";
import { supabase } from "@/lib/supabase";

import { useSearchParams } from "next/navigation";

import { CATEGORIES } from "@/utils/constants";
import {
  extractCategoryName,
  isCategorySearchQuery,
  matchesProductCategory,
  normalizeCategoryKey,
  type CategoryLandingConfig,
} from "@/lib/category-landing";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";
const CATEGORY_ORDER = CATEGORIES;

const SearchQuerySync = ({
  onChange,
}: {
  onChange: (value: string | null) => void;
}) => {
  const searchParams = useSearchParams();
  const q = searchParams.get("search");

  useEffect(() => {
    onChange(q);
  }, [q, onChange]);

  return null;
};

const ShopWithSidebar = ({
  initialProducts,
  initialCategory,
  landingPage,
}: {
  initialProducts?: any[];
  initialCategory?: string;
  landingPage?: CategoryLandingConfig;
}) => {
  const [query, setQuery] = useState<string | null>(null);

  const [products, setProducts] = useState<any[]>(initialProducts || []);
  const [categoriesFromDB, setCategoriesFromDB] = useState<any[]>([]);

  const [loading, setLoading] = useState(!initialProducts);
  const [productStyle, setProductStyle] = useState("grid");
  const [productSidebar, setProductSidebar] = useState(false);
  const [stickyMenu, setStickyMenu] = useState(false);
  const [sortBy, setSortBy] = useState("popular");

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCategory ? [initialCategory] : []
  );
  const [selectedGenders, setSelectedGenders] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState({ from: 0, to: 20000000 });

  const fetchProducts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) {
      const mapped = data.map((item: any) => {
        const allPrices = [
          item.discounted_price,
          item.price,
          item.discounted_price_panjang,
          item.price_panjang
        ].filter(p => p && p > 0);

        const displayPrice = allPrices.length > 0 ? Math.min(...allPrices) : 0;
        const normalPrice = item.price || item.price_panjang || displayPrice;

        return {
          ...item,
          imgs: {
            thumbnails: item.thumbnails || [item.image_url],
            previews: item.previews || [item.image_url]
          },
          discountedPrice: displayPrice,
          price: normalPrice,
          weight: resolveProductUnitWeightGrams(item.weight),
          // Parse string fields into arrays for robust filtering
          colors: typeof item.colors === 'string' ? item.colors.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(item.colors) ? item.colors : []),
          sizes: typeof item.sizes === 'string' ? item.sizes.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(item.sizes) ? item.sizes : []),
          sleeves: typeof item.sleeves === 'string' ? item.sleeves.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(item.sleeves) ? item.sleeves : []),
        };
      });
      setProducts(mapped);
    }
    setLoading(false);
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .order('name', { ascending: true });

    if (data) {
      setCategoriesFromDB(data);
    }
  };


  useEffect(() => {
    let isMounted = true;
    const fetchCategoriesSafe = async () => {
      const { data } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true });
      if (isMounted && data) setCategoriesFromDB(data);
    };

    const fetchProductsSafe = async () => {
      if (products.length === 0) setLoading(true);
      const { data } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (isMounted) {
        if (data) {
          const mapped = data.map((item: any) => {
            const allPrices = [
              item.discounted_price,
              item.price,
              item.discounted_price_panjang,
              item.price_panjang
            ].filter(p => p && p > 0);

            const displayPrice = allPrices.length > 0 ? Math.min(...allPrices) : 0;
            const normalPrice = item.price || item.price_panjang || displayPrice;

            return {
              ...item,
              imgs: {
                thumbnails: item.thumbnails || [item.image_url],
                previews: item.previews || [item.image_url]
              },
              discountedPrice: displayPrice,
              price: normalPrice,
              weight: resolveProductUnitWeightGrams(item.weight),
              colors: typeof item.colors === 'string' ? item.colors.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(item.colors) ? item.colors : []),
              sizes: typeof item.sizes === 'string' ? item.sizes.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(item.sizes) ? item.sizes : []),
              sleeves: typeof item.sleeves === 'string' ? item.sleeves.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(item.sleeves) ? item.sleeves : []),
            };
          });
          setProducts(mapped);
        }
        setLoading(false);
      }
    };

    fetchCategoriesSafe();
    // Always fetch full product list to ensure Category Counts and Filters are accurate
    fetchProductsSafe();
    return () => { isMounted = false; };
  }, []);

  const matchesCategoryName = (item: any, categoryName: string) =>
    matchesProductCategory(item.category, categoryName);

  const checkMatchesSearch = (item: any, q: string) => {
    if (!q) return true;
    const lowQ = q.toLowerCase().trim();
    const isKnownCategory =
      isCategorySearchQuery(lowQ) ||
      categoriesFromDB.some(
        (cat) => normalizeCategoryKey(cat.name) === normalizeCategoryKey(lowQ)
      );

    if (isKnownCategory) {
      return matchesCategoryName(item, lowQ);
    }

    const itemTitle = (item.title || "").toLowerCase();
    const itemCat = extractCategoryName(item.category).toLowerCase().trim();
    return itemTitle.includes(lowQ) || itemCat.includes(lowQ);
  };

  const filteredProducts = products.filter(item => {
    // Normalisasi query (ganti - kembali ke spasi) untuk pencarian yang akurat
    const normalizedQuery = query ? query.replace(/-/g, ' ') : "";

    const matchesSearch = checkMatchesSearch(item, normalizedQuery);

    const matchesCategory = selectedCategories.length === 0 ||
      selectedCategories.some(selectedCat => matchesCategoryName(item, selectedCat));

    const matchesGender = selectedGenders.length === 0 ||
      selectedGenders.some(gen => (item.gender || "").trim().toLowerCase() === gen.trim().toLowerCase());

    const matchesSize = selectedSizes.length === 0 ||
      (item.sizes && item.sizes.some(size => selectedSizes.includes(size)));

    const matchesColor = selectedColors.length === 0 ||
      (item.colors && item.colors.some(color => selectedColors.includes(color)));

    // Gunakan harga kodi (unit price * 20) untuk sinkronisasi dengan UI
    const pricePerKodi = (item.discountedPrice || item.price) * 20;
    const matchesPrice = pricePerKodi >= priceRange.from && pricePerKodi <= priceRange.to;

    return matchesSearch && matchesCategory && matchesGender && matchesSize && matchesColor && matchesPrice;
  });

  // Sort filtered products
  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === "oldest") {
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    }
    // "popular" = newest first (default)
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const handleClearAll = () => {
    setSelectedCategories(initialCategory ? [initialCategory] : []);
    setSelectedGenders([]);
    setSelectedSizes([]);
    setSelectedColors([]);
    setPriceRange({ from: 0, to: 20000000 });
  };

  const handleStickyMenu = () => {
    if (window.scrollY >= 80) {
      setStickyMenu(true);
    } else {
      setStickyMenu(false);
    }
  };

  useEffect(() => {
    if (productSidebar) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
  }, [productSidebar]);

  const options = [
    { label: "Paling Laris", value: "popular" },
    { label: "Produk Lama", value: "oldest" },
  ];

  const getCategoryCount = (categoryName: string) => {
    const normalizedQuery = query ? query.replace(/-/g, ' ') : "";
    return products.filter(item => {
      const matchesSearch = checkMatchesSearch(item, normalizedQuery);
      const matchesGender = selectedGenders.length === 0 ||
        selectedGenders.some(gen => (item.gender || "").trim().toLowerCase() === gen.trim().toLowerCase());
      const pricePerKodi = (item.discountedPrice || item.price) * 20;
      const matchesPrice = pricePerKodi >= priceRange.from && pricePerKodi <= priceRange.to;

      return matchesCategoryName(item, categoryName) && matchesSearch && matchesGender && matchesPrice;
    }).length;
  };

  const getGenderCount = (genderName: string) => {
    const normalizedQuery = query ? query.replace(/-/g, ' ') : "";
    return products.filter(item => {
      const matchesSearch = checkMatchesSearch(item, normalizedQuery);
      const matchesCategory = selectedCategories.length === 0 ||
        selectedCategories.some(selectedCat => matchesCategoryName(item, selectedCat));
      const pricePerKodi = (item.discountedPrice || item.price) * 20;
      const matchesPrice = pricePerKodi >= priceRange.from && pricePerKodi <= priceRange.to;

      const itemGender = (item.gender || "Uniseks").trim().toLowerCase();
      const targetGender = genderName.trim().toLowerCase();

      const matchesGenderFilter = itemGender === targetGender;

      return matchesGenderFilter && matchesSearch && matchesCategory && matchesPrice;
    }).length;
  };

  const getOrderIndex = (name: string) => {
    const normalized = name.trim().toLowerCase() === "aksesoris" ? "Aksesori" : name.trim();
    return CATEGORY_ORDER.indexOf(normalized);
  };

  const categories = categoriesFromDB.length > 0
    ? [...categoriesFromDB]
      .filter(cat => !cat.name.toLowerCase().startsWith("rok") && !cat.name.toLowerCase().startsWith("celana"))
      .sort((a, b) => {
        const indexA = getOrderIndex(a.name);
        const indexB = getOrderIndex(b.name);
        if (indexA === -1 && indexB === -1) return a.name.localeCompare(b.name);
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      })
      .map(cat => ({
        name: cat.name,
        products: getCategoryCount(cat.name),
        isRefined: false
      }))
    : CATEGORIES.map(cat => ({
      name: cat,
      products: getCategoryCount(cat),
      isRefined: false
    }));


  const genders = [
    {
      name: "Laki-laki",
      products: getGenderCount("Laki-laki"),
    },
    {
      name: "Perempuan",
      products: getGenderCount("Perempuan"),
    },
    {
      name: "Uniseks",
      products: getGenderCount("Uniseks"),
    },
  ];

  useEffect(() => {
    window.addEventListener("scroll", handleStickyMenu);

    // closing sidebar while clicking outside
    function handleClickOutside(event) {
      if (!event.target.closest(".sidebar-content")) {
        setProductSidebar(false);
      }
    }

    if (productSidebar) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  });

  return (
    <>
      <React.Suspense fallback={null}>
        <SearchQuerySync onChange={setQuery} />
      </React.Suspense>
      <Breadcrumb
        title={landingPage ? landingPage.categoryName : "Jelajahi Semua Produk"}
        pages={landingPage ? ["toko", "/", landingPage.categoryName] : ["toko", "/", "toko dengan sidebar"]}
        headingAs={landingPage ? "p" : "h1"}
      />
      <section className={`overflow-hidden relative mt-0 pt-[10px] pb-10 ${landingPage ? "lg:pt-10 xl:pt-12" : "lg:pt-20 xl:pt-28"} bg-white`}>
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          {landingPage && (
            <div className="mb-6 lg:mb-8 rounded-xl bg-white border border-gray-3 shadow-1 p-5 sm:p-7">
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-blue bg-[#EEF2FF] px-3 py-1 rounded-full mb-3">
                {landingPage.categoryName} • Harga Grosir Kodian
              </span>
              <h1 className="font-bold text-dark text-xl sm:text-2xl xl:text-[30px] xl:leading-[38px] mb-2.5">
                {landingPage.h1}
              </h1>
              <p className="text-dark-4 text-sm sm:text-base max-w-3xl leading-relaxed">
                {landingPage.subtitle}
              </p>
            </div>
          )}
          <div className="flex gap-7.5">
            {/* <!-- Sidebar Start --> */}
            <div
              className={`sidebar-content fixed lg:static z-[100001] lg:z-1 left-0 top-0 h-[100dvh] lg:h-auto overflow-y-auto overscroll-contain lg:overflow-visible transition-transform duration-300 lg:translate-x-0 max-w-[310px] lg:max-w-[270px] w-full bg-white lg:bg-transparent p-5 lg:p-0 border-r border-gray-3 lg:border-none shadow-xl lg:shadow-none ${productSidebar
                  ? "translate-x-0"
                  : "-translate-x-full lg:translate-x-0"
                }`}
            >
              <button
                onClick={() => setProductSidebar(false)}
                aria-label="close sidebar"
                className="lg:hidden absolute top-4 right-4 text-dark hover:text-blue"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>

              <form onSubmit={(e) => e.preventDefault()}>
                <div className="flex flex-col gap-6">
                  {/* <!-- filter box --> */}
                  <div className="bg-white shadow-1 rounded-lg py-4 px-5">
                    <div className="flex items-center justify-between">
                      <p className="text-[12px] font-black uppercase text-[#212121] tracking-widest">Filter:</p>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="text-blue hover:underline"
                      >
                        Bersihkan Semua
                      </button>
                    </div>
                  </div>

                  {/* <!-- category box --> */}
                  <CategoryDropdown
                    categories={categories}
                    selectedCategories={selectedCategories}
                    setSelectedCategories={setSelectedCategories}
                  />

                  {/* <!-- gender box --> */}
                  <GenderDropdown
                    genders={genders}
                    selectedGenders={selectedGenders}
                    setSelectedGenders={setSelectedGenders}
                  />

                  {/* // <!-- size box --> */}
                  <SizeDropdown
                    selectedSizes={selectedSizes}
                    setSelectedSizes={setSelectedSizes}
                  />

                  {/* // <!-- color box --> */}
                  <ColorsDropdwon
                    selectedColors={selectedColors}
                    setSelectedColors={setSelectedColors}
                  />

                  {/* // <!-- price range box --> */}
                  <PriceDropdown
                    priceRange={priceRange}
                    setPriceRange={setPriceRange}
                  />
                </div>
              </form>
            </div>
            {/* // <!-- Sidebar End --> */}

            {/* // <!-- Content Start --> */}
            <div className="lg:max-w-[720px] xl:max-w-[870px] w-full">
              <div className="rounded-xl bg-white shadow-sm border border-gray-3/50 px-5 py-4 mb-6">
                <div className="flex flex-col gap-4">
                  {/* <!-- Toolbar Controls --> */}
                  <div className="flex items-center justify-between gap-4">
                    {/* <!-- left: filter & sort --> */}
                    <div className="flex items-center gap-2 sm:gap-3">
                      <button
                        onClick={() => setProductSidebar(true)}
                        className="lg:hidden flex items-center gap-2 px-4 h-10 bg-white border border-gray-3 rounded-md text-dark hover:text-blue hover:border-blue transition-colors text-sm font-medium"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                        <span>Filter</span>
                      </button>
                      <CustomSelect options={options} onChange={(val) => setSortBy(val)} />
                    </div>

                    {/* <!-- right: view styles --> */}
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => setProductStyle("grid")}
                        aria-label="button for product grid tab"
                        className={`${productStyle === "grid"
                            ? "bg-blue border-blue text-white"
                            : "text-dark bg-white border-gray-3"
                          } flex items-center justify-center w-10 h-10 rounded-lg border ease-out duration-200 hover:bg-blue hover:border-blue hover:text-white`}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                      </button>

                      <button
                        onClick={() => setProductStyle("list")}
                        aria-label="button for product list tab"
                        className={`${productStyle === "list"
                            ? "bg-blue border-blue text-white"
                            : "text-dark bg-white border-gray-3"
                          } flex items-center justify-center w-10 h-10 rounded-lg border ease-out duration-200 hover:bg-blue hover:border-blue hover:text-white`}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
                      </button>
                    </div>
                  </div>

                  {/* <!-- Product Count --> */}
                  <div className="flex items-center gap-1.5 text-sm text-dark-4">
                    <span>Menampilkan</span>
                    <span className="text-dark font-bold">{sortedProducts.length}</span>
                    <span>Produk</span>
                  </div>
                </div>
              </div>

              {/* <!-- Products Grid Tab Content Start --> */}
              <div
                className={`${productStyle === "grid"
                    ? "grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-x-3 gap-y-5 sm:gap-x-7.5 sm:gap-y-9"
                    : "flex flex-col gap-7.5"
                  }`}
              >
                {loading ? (
                  Array(9).fill(0).map((_, i) => (
                    <div key={i}>
                      <ProductSkeleton />
                    </div>
                  ))
                ) : sortedProducts.length > 0 ? (
                  sortedProducts.map((item, key) =>
                    productStyle === "grid" ? (
                      <SingleGridItem item={item} key={item.id ?? key} />
                    ) : (
                      <SingleListItem item={item} key={item.id ?? key} />
                    )
                  )
                ) : (
                  <div className="col-span-full py-20 text-center">
                    <p className="text-xl font-medium text-dark">Maaf, produk tidak ditemukan.</p>
                    <p className="text-gray-500 mt-2">Coba gunakan kata kunci lain.</p>
                  </div>
                )}
              </div>
              {/* <!-- Products Grid Tab Content End --> */}
            </div>
            {/* // <!-- Content End --> */}
          </div>

          {landingPage && (
            <div className="mt-12 lg:mt-16 rounded-xl border border-gray-3 bg-gray-1/60 p-6 sm:p-8">
              <h2 className="font-bold text-dark text-lg sm:text-xl mb-4">
                {landingPage.seoTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                {landingPage.highlights.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-dark-3">
                    <span className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-blue/10 text-blue flex items-center justify-center text-xs font-bold">
                      ✓
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-3 text-sm sm:text-base text-dark-4 leading-relaxed">
                {landingPage.seoParagraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
};

export default ShopWithSidebar;
