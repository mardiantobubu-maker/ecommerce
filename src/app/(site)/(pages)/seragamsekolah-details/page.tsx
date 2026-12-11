import React from "react";
import ShopDetails from "@/components/ShopDetails";
import { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { buildProductPageMetadata, loadProductPageData } from "@/lib/product-detail-page";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ id?: string }>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { id } = await searchParams;
  return buildProductPageMetadata({ id });
}

const SeragamSekolahDetailsPage = async ({ searchParams }: Props) => {
  const { id } = await searchParams;
  const { initialProduct, productSchema, redirectPath } = await loadProductPageData({ id });

  if (redirectPath) {
    permanentRedirect(redirectPath);
  }

  return (
    <>
      {productSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
        />
      )}
      <React.Suspense fallback={null}>
        <ShopDetails initialProduct={initialProduct} />
      </React.Suspense>
    </>
  );
};

export default SeragamSekolahDetailsPage;
