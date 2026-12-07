"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";

declare global {
  interface Window {
    renderOptIn?: () => void;
    gapi?: {
      load: (moduleName: string, callback: () => void) => void;
      surveyoptin?: {
        render: (config: {
          merchant_id: number;
          order_id: string;
          email: string;
          delivery_country: string;
          estimated_delivery_date: string;
          products?: Array<{ gtin: string }>;
          opt_in_style?: string;
        }) => void;
      };
    };
  }
}

const GCR_MERCHANT_ID = 5924154801;
const GCR_PLATFORM_SCRIPT_ID = "google-platform-gcr-script";
const GCR_PLATFORM_SCRIPT_SRC =
  "https://apis.google.com/js/platform.js?onload=renderOptIn";

const MONTH_MAP_ID: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

function formatDateYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getEstimatedDeliveryDate(order: any): string {
  const baseDate = order?.created_at ? new Date(order.created_at) : new Date();
  const validBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

  if (order?.is_booking && typeof order?.booking_period === "string") {
    const match = order.booking_period.match(
      /(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/i
    );
    if (match) {
      const monthIndex = MONTH_MAP_ID[match[1].toLowerCase()];
      const year = Number(match[2]);
      if (monthIndex !== undefined && !Number.isNaN(year)) {
        const bookingDate = new Date(year, monthIndex, 15);
        if (bookingDate.getTime() > validBase.getTime()) {
          return formatDateYMD(bookingDate);
        }
      }
    }
    const fallbackBooking = new Date(validBase);
    fallbackBooking.setDate(fallbackBooking.getDate() + 14);
    return formatDateYMD(fallbackBooking);
  }

  const shippingMethod = String(order?.shipping_method || "").toLowerCase();
  let transitDays = 5;
  if (shippingMethod === "free") transitDays = 2;
  else if (shippingMethod === "jnt") transitDays = 3;
  else if (shippingMethod === "jne" || shippingMethod === "sicepat") transitDays = 4;

  const estimated = new Date(validBase);
  estimated.setDate(estimated.getDate() + transitDays);
  return formatDateYMD(estimated);
}

function extractValidGtins(items: any[]): Array<{ gtin: string }> {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const products: Array<{ gtin: string }> = [];

  for (const item of items) {
    const rawGtin = item?.gtin ?? item?.barcode ?? item?.ean;
    if (typeof rawGtin === "string" || typeof rawGtin === "number") {
      const cleaned = String(rawGtin).trim();
      if (/^\d{8}(\d{4,6})?$/.test(cleaned) && !seen.has(cleaned)) {
        seen.add(cleaned);
        products.push({ gtin: cleaned });
      }
    }
  }

  return products;
}

export default function GoogleCustomerReviewsOptIn({
  order,
  customerEmail,
}: {
  order: any | null;
  customerEmail?: string | null;
}) {
  const latestOrderRef = useRef<{ order: any | null; email: string | null }>({
    order,
    email: customerEmail || null,
  });
  latestOrderRef.current = { order, email: customerEmail || null };

  const tryRenderOptIn = () => {
    if (typeof window === "undefined" || !window.gapi?.load) return;
    const currentOrder = latestOrderRef.current.order;
    const email = latestOrderRef.current.email;
    if (!currentOrder?.id || !email) return;

    const orderId = String(currentOrder.id);
    const storageKey = `gcr_optin_${orderId}`;
    try {
      if (window.sessionStorage.getItem(storageKey) === "1") {
        return;
      }
    } catch {
      // Ignore storage access restrictions
    }

    const estimatedDeliveryDate = getEstimatedDeliveryDate(currentOrder);
    const validProducts = extractValidGtins(currentOrder.items);

    window.gapi.load("surveyoptin", () => {
      if (!window.gapi?.surveyoptin?.render) return;
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // Ignore storage access restrictions
      }
      window.gapi.surveyoptin.render({
        merchant_id: GCR_MERCHANT_ID,
        order_id: orderId,
        email,
        delivery_country: "ID",
        estimated_delivery_date: estimatedDeliveryDate,
        ...(validProducts.length > 0 ? { products: validProducts } : {}),
      });
    });
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.renderOptIn = () => {
      tryRenderOptIn();
    };
    tryRenderOptIn();
  }, [order?.id, customerEmail]);

  return (
    <Script
      id={GCR_PLATFORM_SCRIPT_ID}
      src={GCR_PLATFORM_SCRIPT_SRC}
      strategy="afterInteractive"
      onLoad={() => tryRenderOptIn()}
    />
  );
}
