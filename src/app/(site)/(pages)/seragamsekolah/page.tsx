import React from "react";
import ShopWithSidebar from "@/components/ShopWithSidebar";
import { supabase } from "@/lib/supabase";
import { domain, generateBreadcrumbSchema, generateCollectionPageSchema } from "@/lib/seo";
import { normalizeProduct } from "@/lib/product-format";

import { Metadata } from "next";
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Seragam Sekolah & Grosir Sekolah SD, SMP, SMA Lengkap",
  description: "Pusat seragam sekolah dan grosir sekolah terlengkap langsung konveksi: grosir sekolah SD putih merah, grosir sekolah SMP putih biru, grosir sekolah SMA putih abu-abu, Pramuka, dan Batik harga kodian.",
  keywords: [
    "seragam sekolah",
    "grosir sekolah",
    "grosir sekolah sd",
    "grosir sekolah smp",
    "grosir sekolah sma",
    "grosir seragam sekolah",
    "toko seragam sekolah",
    "seragam sekolah kodian",
  ],
  openGraph: {
    title: "Grosir Sekolah SD, SMP, SMA & Toko Seragam Lengkap",
    description: "Belanja grosir sekolah SD, SMP, SMA, Pramuka, dan Batik langsung dari pabrik konveksi dengan harga kodian terbaik.",
    url: `${domain}/seragamsekolah`,
    type: "website",
  },
  alternates: {
    canonical: `${domain}/seragamsekolah`,
  },
};

const SeragamSekolahPage = async () => {
  const { data } = await supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  const initialProducts = (data || []).map((item: any) => normalizeProduct(item)).filter(Boolean);

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Beranda", url: domain },
    { name: "Seragam Sekolah", url: `${domain}/seragamsekolah` },
  ]);

  const collectionSchema = generateCollectionPageSchema({
    name: "Seragam Sekolah & Grosir Sekolah SD, SMP, SMA Lengkap",
    description:
      "Pusat seragam sekolah dan grosir sekolah terlengkap langsung konveksi: seragam SD, SMP, SMA, Pramuka, dan Batik harga kodian.",
    url: `${domain}/seragamsekolah`,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      <React.Suspense fallback={null}>
        <ShopWithSidebar initialProducts={initialProducts} />
      </React.Suspense>
    </>
  );
};

export default SeragamSekolahPage;
