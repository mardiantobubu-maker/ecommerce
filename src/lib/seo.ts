import { getProductAbsoluteUrl } from "@/lib/product-url";

export const domain = (process.env.NEXT_PUBLIC_SITE_URL || "https://seragamgrosir.com").replace(/\/+$/, "");

export function generateOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Seragam Grosir - Toko Seragam Sekolah",
    alternateName: "Grosir Sekolah SD SMP SMA",
    description:
      "Pusat grosir sekolah tangan pertama langsung konveksi. Melayani grosir sekolah SD, grosir sekolah SMP, dan grosir sekolah SMA harga pabrik.",
    url: domain,
    logo: `${domain}/images/logo/logo.svg`,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+6287794945670",
      contactType: "customer service"
    }
  };
}

export function generateWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: domain,
    name: "Seragam Grosir | Seragam Sekolah & Grosir Sekolah SD, SMP, SMA",
    alternateName: "Seragam Sekolah - Grosir Sekolah SD SMP SMA",
    potentialAction: {
      "@type": "SearchAction",
      target: `${domain}/seragamsekolah?search={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  };
}

export function generateStoreSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WholesaleStore",
    name: "Seragam Grosir - Pusat Seragam Sekolah",
    alternateName: "Grosir Sekolah SD SMP SMA",
    description:
      "Supplier dan konveksi seragam sekolah tangan pertama di Jakarta. Menyediakan grosir sekolah SD, grosir sekolah SMP, grosir sekolah SMA, seragam pramuka, batik sekolah, dan aksesoris harga kodian.",
    url: domain,
    image: `${domain}/images/hero/og-seragam-sekolah.jpg`,
    telephone: "+6287794945670",
    email: "adminseragamsekolah@gmail.com",
    priceRange: "Rp25.000 - Rp1.600.000",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Jl. Ulujami Raya, Gg. Rajai, No. 70, Blok F, RT.003/RW.04, Kel. Ulujami, Kec. Pesanggrahan",
      addressLocality: "Jakarta Selatan",
      addressRegion: "DKI Jakarta",
      postalCode: "12250",
      addressCountry: "ID",
    },
    areaServed: {
      "@type": "Country",
      name: "Indonesia",
    },
    knowsAbout: [
      "seragam sekolah",
      "grosir sekolah",
      "grosir sekolah sd",
      "grosir sekolah smp",
      "grosir sekolah sma",
      "seragam pramuka",
      "seragam batik sekolah",
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Katalog Seragam Sekolah & Grosir Sekolah",
      itemListElement: [
        {
          "@type": "OfferCatalog",
          name: "Seragam Sekolah Lengkap",
          url: `${domain}/seragamsekolah`,
        },
        {
          "@type": "OfferCatalog",
          name: "Grosir Sekolah SD (Putih Merah)",
          url: `${domain}/seragam-sd`,
        },
        {
          "@type": "OfferCatalog",
          name: "Grosir Sekolah SMP (Putih Biru)",
          url: `${domain}/seragam-smp`,
        },
        {
          "@type": "OfferCatalog",
          name: "Grosir Sekolah SMA (Putih Abu-Abu)",
          url: `${domain}/seragam-sma`,
        },
        {
          "@type": "OfferCatalog",
          name: "Seragam Pramuka SD SMP SMA",
          url: `${domain}/seragam-pramuka`,
        },
        {
          "@type": "OfferCatalog",
          name: "Konveksi Seragam Batik Sekolah",
          url: `${domain}/seragam-batik`,
        },
        {
          "@type": "OfferCatalog",
          name: "Aksesoris Seragam Sekolah",
          url: `${domain}/aksesoris`,
        },
      ],
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "08:00",
        closes: "17:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Saturday"],
        opens: "08:00",
        closes: "12:00",
      },
    ],
  };
}

export function generateHomeNavigationSchema() {
  const navLinks = [
    { name: "Seragam Sekolah & Grosir Sekolah Lengkap", url: `${domain}/seragamsekolah` },
    { name: "Grosir Sekolah SD", url: `${domain}/seragam-sd` },
    { name: "Grosir Sekolah SMP", url: `${domain}/seragam-smp` },
    { name: "Grosir Sekolah SMA", url: `${domain}/seragam-sma` },
    { name: "Seragam Pramuka", url: `${domain}/seragam-pramuka` },
    { name: "Seragam Batik Sekolah", url: `${domain}/seragam-batik` },
    { name: "Aksesoris Sekolah", url: `${domain}/aksesoris` },
    { name: "Panduan Seragam Sekolah", url: `${domain}/blogs/seragamsekolah` },
  ];

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Kategori Seragam Sekolah & Grosir Sekolah",
    itemListElement: navLinks.map((item, idx) => ({
      "@type": "SiteNavigationElement",
      position: idx + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

export function generateBreadcrumbSchema(
  items: Array<{ name: string; url: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function generateCollectionPageSchema(params: {
  name: string;
  description: string;
  url: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: params.name,
    description: params.description,
    url: params.url,
    isPartOf: {
      "@type": "WebSite",
      url: domain,
      name: "Seragam Grosir",
    },
  };
}

export function generateFaqSchema(
  items: Array<{ question: string; answer: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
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
