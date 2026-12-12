import { Metadata } from "next";
import { notFound } from "next/navigation";
import { domain, generateProductSchema } from "@/lib/seo";
import { supabase } from "@/lib/supabase";
import { normalizeProduct } from "@/lib/product-format";
import { buildProductSeoDetails } from "@/lib/product-seo";
import { getProductAbsoluteUrl, getProductPath, slugifyProductTitle } from "@/lib/product-url";
import { calculateKodiPrice } from "@/utils/kodiPricing";

function decodeSlug(slug?: string): string {
  if (!slug) return "";
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

async function fetchProductByIdOrSlug(id?: string, slug?: string) {
  if (id) {
    const normalizedId = Number(id);
    const lookupId = Number.isNaN(normalizedId) ? id : normalizedId;

    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("id", lookupId)
      .maybeSingle();

    return data || null;
  }

  const normalizedSlug = slugifyProductTitle(decodeSlug(slug));
  if (!normalizedSlug) return null;

  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("id", { ascending: true });

  return (
    (products || []).find(
      (item: any) => slugifyProductTitle(item?.title) === normalizedSlug
    ) || null
  );
}

/** Generate SEO metadata and canonical URL for a product detail route. */
export async function buildProductPageMetadata({
  id,
  slug,
}: {
  id?: string;
  slug?: string;
}): Promise<Metadata> {
  if (!id && !slug) {
    return { title: "Detail Produk | Seragam Sekolah" };
  }

  const product = await fetchProductByIdOrSlug(id, slug);
  if (!product) {
    return { title: "Produk Tidak Ditemukan | Seragam Sekolah" };
  }

  const normalized = normalizeProduct(product);
  const seoDetails = buildProductSeoDetails(normalized);
  const fullTitle = `${product.title} - Harga Grosir Pabrik`;
  const canonicalUrl = getProductAbsoluteUrl(domain, product.id, product.title);

  return {
    title: fullTitle,
    description: seoDetails.metaDescription,
    openGraph: {
      title: fullTitle,
      description: seoDetails.metaDescription,
      url: canonicalUrl,
      images: [product.image_url],
    },
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

/** Load product detail data, JSON-LD schema, and canonical redirect path if URL lacks/mismatches slug. */
export async function loadProductPageData({
  id,
  slug,
}: {
  id?: string;
  slug?: string;
}) {
  if (!id && !slug) {
    return {
      initialProduct: null,
      productSchema: null,
      redirectPath: null as string | null,
    };
  }

  const product = await fetchProductByIdOrSlug(id, slug);
  if (!product) {
    notFound();
  }

  const expectedSlug = slugifyProductTitle(product.title);
  const decodedCurrentSlug = decodeSlug(slug);
  const needsCanonicalRedirect =
    Boolean(expectedSlug) &&
    (!id || decodedCurrentSlug !== expectedSlug);

  if (needsCanonicalRedirect) {
    return {
      initialProduct: null,
      productSchema: null,
      redirectPath: getProductPath(product.id, product.title),
    };
  }

  const { data: testimonialsData } = await supabase
    .from("testimonials")
    .select("name, rating, comment, created_at")
    .eq("product_id", product.id)
    .order("created_at", { ascending: false });

  const initialProduct = normalizeProduct(product);
  const seoDetails = buildProductSeoDetails(initialProduct);
  const allValidReviews = (testimonialsData || [])
    .map((r: any) => ({
      author: String(r.name || "").trim(),
      rating: Number(r.rating),
      comment: String(r.comment || "").replace(/\s+/g, " ").trim(),
      datePublished: r.created_at
        ? new Date(r.created_at).toISOString().split("T")[0]
        : undefined,
    }))
    .filter((r) => Boolean(r.author) && r.rating >= 1 && r.rating <= 5 && Boolean(r.comment));

  const formattedReviews = allValidReviews.slice(0, 10);

  const reviewCount =
    allValidReviews.length > 0
      ? allValidReviews.length
      : Number(product.reviews || 0);
  const ratingValue =
    allValidReviews.length > 0
      ? Number(
          (
            allValidReviews.reduce(
              (sum: number, r) => sum + r.rating,
              0
            ) / allValidReviews.length
          ).toFixed(1)
        )
      : Number(product.rating || 0);

  const productSchema = generateProductSchema({
    id: product.id,
    name: product.title,
    description: seoDetails.schemaDescription,
    image: product.image_url,
    price: calculateKodiPrice(
      initialProduct.discountedPrice || initialProduct.price || 0
    ),
    sku: `SRG-${product.id}`,
    inStock: (product.stock || 0) > 0,
    ratingValue,
    reviewCount,
    reviews: formattedReviews,
  });

  return {
    initialProduct,
    productSchema,
    redirectPath: null as string | null,
  };
}
