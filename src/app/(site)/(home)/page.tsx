import Home from "@/components/Home";
import Hero from "@/components/Home/Hero";
import { Metadata } from "next";
import {
  domain,
  generateHomeNavigationSchema,
  generateOrganizationSchema,
  generateStoreSchema,
  generateWebSiteSchema,
} from "@/lib/seo";
import { supabase } from "@/lib/supabase";
import { normalizeImageSrc } from "@/lib/image-url";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Seragam Sekolah & Grosir Sekolah SD SMP SMA - Harga Pabrik",
  description: "Pusat seragam sekolah dan grosir sekolah tangan pertama langsung konveksi. Sedia seragam sekolah SD, grosir sekolah SMP, dan grosir sekolah SMA kualitas premium dengan harga kodian termurah.",
  keywords: [
    "seragam sekolah",
    "grosir sekolah",
    "grosir sekolah sd",
    "grosir sekolah smp",
    "grosir sekolah sma",
    "grosir seragam sekolah SD SMP SMA",
    "supplier seragam sekolah tangan pertama",
    "konveksi seragam sekolah harga pabrik",
    "seragam sekolah kodian",
  ],
  openGraph: {
    title: "Grosir Sekolah SD SMP SMA - Supplier Seragam Harga Pabrik",
    description: "Pusat grosir sekolah SD, grosir sekolah SMP, dan grosir sekolah SMA langsung konveksi dengan harga kodian terbaik ke seluruh Indonesia.",
    url: domain,
    type: "website",
  },
  alternates: {
    canonical: domain,
  },
};

export default async function HomePage() {
  const orgSchema = generateOrganizationSchema();
  const webSchema = generateWebSiteSchema();
  const storeSchema = generateStoreSchema();
  const homeNavSchema = generateHomeNavigationSchema();

  // Fetch data on the server for better LCP/FCP
  const [
    { data: categoriesData },
    { data: bestSellersData },
    { data: newArrivalsData },
    { data: bannersData },
    { data: blogsData }
  ] = await Promise.all([
    supabase.from('categories').select('*').order('name', { ascending: true }),
    supabase.from('products').select('*').eq('is_best', true).order('rating', { ascending: false }).limit(6),
    supabase.from('products').select('*').eq('is_new', true).order('created_at', { ascending: false }).limit(4),
    supabase.from('home_banners').select('*').order('id', { ascending: true }),
    supabase.from('blogs').select('id, title, slug, category, date, views, img, created_at').order('created_at', { ascending: false }).limit(8)
  ]);

  const fixImageUrl = (url: string) => normalizeImageSrc(url);

  const categories = categoriesData?.map(cat => ({
    id: cat.id,
    title: cat.name,
    img: fixImageUrl(cat.image_url)
  })) || [];

  const mapProduct = (item: any) => {
    const mainImg = fixImageUrl(item.image_url);
    const thumbnails = (item.thumbnails || [item.image_url]).map(fixImageUrl);
    const previews = (item.previews || [item.image_url]).map(fixImageUrl);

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
      image_url: mainImg,
      imgs: {
        thumbnails,
        previews
      },
      discountedPrice: displayPrice,
      price: normalPrice
    };
  };

  const bestSellers = bestSellersData?.map(mapProduct) || [];
  const newArrivals = newArrivalsData?.map(mapProduct) || [];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeNavSchema) }}
      />
      <Hero initialBanners={bannersData || []} />
      <Home 
        initialCategories={categories}
        initialBestSellers={bestSellers}
        initialNewArrivals={newArrivals}
        initialBlogs={blogsData || []}
      />
    </>
  );
}
