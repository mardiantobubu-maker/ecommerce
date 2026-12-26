"use client";
import React from "react";
import { STORE_PICKUP_LOCATION } from "@/lib/store-location";

interface StorePickupAddressProps {
  compact?: boolean;
  className?: string;
  showMapsLink?: boolean;
}

/** Displays the store pickup address and optional Google Maps link for COD orders. */
export default function StorePickupAddress({
  compact = false,
  className = "",
  showMapsLink = true,
}: StorePickupAddressProps) {
  return (
    <div
      className={`rounded-xl border border-green/20 bg-white ${
        compact ? "p-3.5" : "p-4"
      } ${className}`.trim()}
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-wider text-green mb-1">
            Alamat Tujuan (Datang ke Toko)
          </p>
          <p className="text-sm font-bold text-dark">
            {STORE_PICKUP_LOCATION.name}
          </p>
          <p className="text-xs text-dark-4 mt-1 leading-relaxed">
            {STORE_PICKUP_LOCATION.fullAddress}
          </p>
        </div>

        {showMapsLink && (
          <a
            href={STORE_PICKUP_LOCATION.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-green/10 text-green hover:bg-green hover:text-white text-xs font-bold transition-all shrink-0"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            Buka di Google Maps →
          </a>
        )}
      </div>
    </div>
  );
}
