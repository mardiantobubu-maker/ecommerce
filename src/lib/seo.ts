import { getProductAbsoluteUrl } from "@/lib/product-url";

export const domain = (process.env.NEXT_PUBLIC_SITE_URL || "https://seragamgrosir.com").replace(/\/+$/, "");

export function generateOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Toko Seragam Sekolah",
    url: domain,
    logo: `${domain}/images/logo/logo.svg`,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+6288211346422",
      contactType: "customer service"
    }
  };
}

export function generateWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: domain,
    name: "Seragam Sekolah Terbaik | Toko Seragam Lengkap",
    potentialAction: {
      "@type": "SearchAction",
      target: `${domain}/seragamsekolah?search={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  };
}

export function generateProductSchema(product: {
  id?: string | number;
  name: string;
  description: string;
  image: string;
  price: number | string;
  sku: string;
  inStock: boolean;
  ratingValue?: number;
  reviewCount?: number;
  reviews?: Array<{
    author: string;
    rating: number;
    comment: string;
    datePublished?: string;
  }>;
}) {
  const now = new Date();
  const validFrom = now.toISOString().split("T")[0];
  const validUntilDate = new Date(now);
  validUntilDate.setFullYear(validUntilDate.getFullYear() + 1);
  const priceValidUntil = validUntilDate.toISOString().split("T")[0];

  const imageUrl = product.image?.startsWith("http")
    ? product.image
    : `${domain}${product.image?.startsWith("/") ? "" : "/"}${product.image || ""}`;

  const cleanDescription = (product.description || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const finalDescription =
    cleanDescription ||
    `Grosir ${product.name} kualitas premium langsung dari konveksi tangan pertama. Bahan kuat, nyaman dipakai, dan harga pabrik untuk sekolah maupun distributor di seluruh Indonesia.`;

  const schema: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: imageUrl,
    description: finalDescription,
    sku: product.sku,
    mpn: product.sku,
    brand: {
      "@type": "Brand",
      name: "Seragam Grosir",
    },
    offers: {
      "@type": "Offer",
      url: product.id
        ? getProductAbsoluteUrl(domain, product.id, product.name)
        : `${domain}/seragamsekolah-details`,
      priceCurrency: "IDR",
      price: product.price,
      validFrom,
      priceValidUntil,
      itemCondition: "https://schema.org/NewCondition",
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: "Seragam Grosir"
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "ID",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 7,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
      },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: 0,
          currency: "IDR",
        },
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "ID",
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: 1,
            maxValue: 2,
            unitCode: "DAY",
          },
          transitTime: {
            "@type": "QuantitativeValue",
            minValue: 1,
            maxValue: 5,
            unitCode: "DAY",
          },
        },
      },
    }
  };

  if (product.reviewCount && product.reviewCount > 0 && product.ratingValue && product.ratingValue > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: product.ratingValue,
      reviewCount: product.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (product.reviews && product.reviews.length > 0) {
    schema.review = product.reviews.map((rev) => ({
      "@type": "Review",
      author: {
        "@type": "Person",
        name: rev.author,
      },
      reviewRating: {
        "@type": "Rating",
        ratingValue: rev.rating,
        bestRating: 5,
        worstRating: 1,
      },
      reviewBody: rev.comment,
      ...(rev.datePublished ? { datePublished: rev.datePublished } : {}),
    }));
  }

  return schema;
}
