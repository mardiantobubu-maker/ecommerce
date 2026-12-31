import { cache } from "react";
import { Metadata } from "next";
import { unstable_cache } from "next/cache";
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

const getCachedProductById = unstable_cache(
  async (id: string) => {
    const normalizedId = Number(id);
    const lookupId = Number.isNaN(normalizedId) ? id : normalizedId;

    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("id", lookupId)
      .maybeSingle();

    return data || null;
  },
  ["product-by-id"],
  { revalidate: 60, tags: ["products"] }
);

const getCachedProductSlugIndex = unstable_cache(
  async () => {
    const { data } = await supabase
      .from("products")
      .select("id, title")
      .order("id", { ascending: true });

    return data || [];
  },
  ["product-slug-index"],
  { revalidate: 60, tags: ["products"] }
);

const getCachedProductTestimonials = unstable_cache(
  async (productId: string) => {
    const normalizedId = Number(productId);
    const lookupId = Number.isNaN(normalizedId) ? productId : normalizedId;

    const { data, error } = await supabase
      .from("testimonials")
      .select("id, name, role, image_url, rating, comment, created_at")
      .eq("product_id", lookupId)
      .order("created_at", { ascending: false });

    if (error) return [];
    return data || [];
  },
  ["product-testimonials"],
  { revalidate: 60, tags: ["products", "product-reviews"] }
);

const fetchProductByIdOrSlug = cache(async (id?: string, slug?: string) => {
  if (id) {
    return getCachedProductById(id);
  }

  const normalizedSlug = slugifyProductTitle(decodeSlug(slug));
  if (!normalizedSlug) return null;

  const products = await getCachedProductSlugIndex();
  const match = products.find(
    (item: any) => slugifyProductTitle(item?.title) === normalizedSlug
  );

  if (!match?.id) return null;
  return getCachedProductById(String(match.id));
});

/** Resolve the canonical 1-hop redirect path for a product ID, or null if deleted/missing. */
export async function resolveProductRedirectPathById(
  id?: string
): Promise<string | null> {
  if (!id?.trim()) return "/seragamsekolah";

  const product = await getCachedProductById(id);
  if (!product) return null;

  return getProductPath(product.id, product.title);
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

/** Load product detail data, JSON-LD schema, initial reviews, and canonical redirect path if URL lacks/mismatches slug. */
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
      initialReviews: null as any[] | null,
      productSchema: null,
      redirectPath: null as string | null,
    };
  }

  const [product, prefetchedTestimonials] = await Promise.all([
    fetchProductByIdOrSlug(id, slug),
    id ? getCachedProductTestimonials(id) : Promise.resolve(null),
  ]);

  if (!product) {
    notFound();
  }

  const expectedSlug = slugifyProductTitle(product.title);
  const decodedCurrentSlug = decodeSlug(slug);
  const needsCanonicalRedirect =
    Boolean(expectedSlug) &&
    (!id || String(id) !== String(product.id) || decodedCurrentSlug !== expectedSlug);

  if (needsCanonicalRedirect) {
    return {
      initialProduct: null,
      initialReviews: null as any[] | null,
      productSchema: null,
      redirectPath: getProductPath(product.id, product.title),
    };
  }

  const testimonialsData =
    prefetchedTestimonials !== null && String(product.id) === String(id)
      ? prefetchedTestimonials
      : await getCachedProductTestimonials(String(product.id));

  const uniqueRawReviews = (testimonialsData || []).filter(
    (item: any, index: number, arr: any[]) =>
      arr.findIndex(
        (other: any) =>
          other.name === item.name &&
          other.comment === item.comment &&
          other.rating === item.rating
      ) === index
  );

  const initialReviews = uniqueRawReviews.map((item: any) => ({
    id: item.id,
    name: item.name,
    role: item.role,
    image: item.image_url || "/images/users/user-01.jpg",
    rating: item.rating,
    comment: item.comment,
  }));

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
    initialReviews,
    productSchema,
    redirectPath: null as string | null,
  };
}
