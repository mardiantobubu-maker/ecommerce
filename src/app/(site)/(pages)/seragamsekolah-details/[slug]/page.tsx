import React from "react";
import ShopDetails from "@/components/ShopDetails";
import { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { buildProductPageMetadata, loadProductPageData } from "@/lib/product-detail-page";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ id?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, { id }] = await Promise.all([params, searchParams]);
  return buildProductPageMetadata({ id, slug });
}

const SeragamSekolahDetailBySlugPage = async ({ params, searchParams }: Props) => {
  const [{ slug }, { id }] = await Promise.all([params, searchParams]);
  const { initialProduct, initialReviews, productSchema, redirectPath } = await loadProductPageData({
    id,
    slug,
  });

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
        <ShopDetails initialProduct={initialProduct} initialReviews={initialReviews} />
      </React.Suspense>
    </>
  );
};

export default SeragamSekolahDetailBySlugPage;
