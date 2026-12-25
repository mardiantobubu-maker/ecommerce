"use client";
import React, { useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/redux/store";
import { Product } from "@/types/product";
import { useModalContext } from "@/app/context/QuickViewModalContext";
import { updateQuickView } from "@/redux/features/quickView-slice";
import { addItemToCart } from "@/redux/features/cart-slice";
import { addItemToWishlist, removeItemFromWishlist } from "@/redux/features/wishlist-slice";
import { updateproductDetails } from "@/redux/features/product-details";
import Link from "next/link";
import Image from "next/image";

import { useCartSync } from "@/hooks/useCartSync";
import { useWishlistSync } from "@/hooks/useWishlistSync";
import { KODI_SIZE, calculateKodiPrice, formatRupiah } from "@/utils/kodiPricing";
import { normalizeImageSrc } from "@/lib/image-url";
import { getProductPath } from "@/lib/product-url";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";

const ProductItem = ({
  item,
  priority = false,
  viewMode = "default",
}: {
  item: Product;
  priority?: boolean;
  viewMode?: "default" | "grid" | "list";
}) => {
  const isGridCompact = viewMode === "grid";
  const isListLayout = viewMode === "list";
  const [imgLoaded, setImgLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const imageSrc = normalizeImageSrc(item.imgs?.previews?.[0], "/images/products/terbaru-seragam-sd.webp");

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setImgLoaded(true);
    }
  }, [imageSrc]);
  const { openModal } = useModalContext();
  const dispatch = useAppDispatch();
  const wishlistItems = useAppSelector((state) => state.wishlistReducer.items);
  const isWishlisted = wishlistItems.some((wItem) => wItem.id === item.id);
  const { syncCartItemToSupabase } = useCartSync();
  const { syncItemToSupabase } = useWishlistSync();

  // update the QuickView state
  const handleQuickViewUpdate = () => {
    dispatch(updateQuickView({ ...item }));
  };

  // add to cart - Default to 1 Kodi (20 Pcs) for B2B
  const handleAddToCart = async () => {
    const unitWeight = resolveProductUnitWeightGrams(item.weight);
    dispatch(
      addItemToCart({
        ...item,
        weight: unitWeight,
        quantity: KODI_SIZE,
      })
    );
    await syncCartItemToSupabase({ ...item, weight: unitWeight, quantity: KODI_SIZE });
  };

  const handleItemToWishList = async () => {
    if (isWishlisted) {
      dispatch(removeItemFromWishlist(item.id));
      await syncItemToSupabase(item, false);
    } else {
      dispatch(
        addItemToWishlist({
          ...item,
          status: "available",
          quantity: 1,
        })
      );
      await syncItemToSupabase({ ...item, quantity: 1 }, true);
    }
  };

  const handleProductDetails = () => {
    dispatch(updateproductDetails({ ...item }));
  };

  const kodiPrice = calculateKodiPrice(item.discountedPrice || 0);

  return (
    <div
      className={`group bg-white transition-all hover:shadow-xl rounded-[10px] border border-transparent hover:border-gray-100 ${
        isListLayout
          ? "p-4 h-full flex flex-col sm:flex-row sm:items-center sm:gap-6 lg:gap-4 xl:gap-5"
          : isGridCompact
            ? "p-2.5 sm:p-4 h-full flex flex-col"
            : "p-4"
      }`}
    >
      {/* Image Section - Top */}
      <div
        className={`relative aspect-square bg-white rounded-[8px] overflow-hidden ${
          isListLayout
            ? "w-full sm:w-[240px] md:w-[270px] lg:w-[190px] xl:w-[230px] shrink-0 mb-4 sm:mb-0"
            : isGridCompact
              ? "w-full mb-2.5 sm:mb-4"
              : "w-full mb-4"
        }`}
      >
        {!imgLoaded && (
          <div className="absolute inset-4 rounded-[8px] bg-gray-100 animate-pulse pointer-events-none" />
        )}
        <Link
          href={getProductPath(item.id, item.title)}
          onClick={() => handleProductDetails()}
          className="w-full h-full flex items-center justify-center relative"
        >
          <Image 
            ref={imgRef}
            src={imageSrc} 
            alt={item.title} 
            fill
            sizes={
              isGridCompact
                ? "(max-width: 639px) 50vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 25vw"
                : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            }
            priority={priority}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgLoaded(true)}
            className={`object-contain group-hover:scale-105 transition-transform duration-500 ${
              isGridCompact ? "p-1.5 sm:p-4" : "p-4"
            }`}
          />
        </Link>

        {/* Action Buttons on Hover */}
        <div
          className={`absolute inset-x-5 bottom-12 items-center justify-center gap-1 opacity-0 translate-y-3 ease-out duration-500 group-hover:opacity-100 group-hover:translate-y-0 z-20 ${
            isGridCompact ? "hidden sm:flex" : "flex"
          }`}
        >
          {/* Quick View / Eye Button */}
          <button
            onClick={() => {
              openModal();
              handleQuickViewUpdate();
            }}
            id="newOne"
            aria-label="button for quick view"
            className="flex items-center justify-center w-10 h-10 shrink-0 rounded-full shadow-lg bg-white text-dark hover:bg-gray-100 transition-all border border-gray-3/30"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          {/* Pilih Ukuran Button */}
          <Link
            href={getProductPath(item.id, item.title)}
            onClick={() => handleProductDetails()}
            className="flex-1 inline-flex justify-center items-center font-extrabold text-[12px] h-11 px-2 rounded-full bg-blue text-white shadow-lg hover:bg-blue-dark transition-all uppercase tracking-tight whitespace-nowrap"
          >
            Pilih Ukuran
          </Link>

          {/* Wishlist / Love Button */}
          <button
            onClick={() => handleItemToWishList()}
            aria-label="button for favorite select"
            className={`flex items-center justify-center w-10 h-10 shrink-0 rounded-full shadow-lg transition-all duration-300 border relative group/love ${
              isWishlisted 
                ? "bg-gradient-to-br from-red-light to-red text-white border-transparent" 
                : "bg-white/90 backdrop-blur-sm text-dark hover:text-red border-gray-3/30"
            }`}
          >
            <svg 
              width="18" 
              height="18" 
              viewBox="0 0 24 24" 
              fill={isWishlisted ? "currentColor" : "none"} 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
              className={`transition-all duration-300 ${isWishlisted ? 'drop-shadow-sm' : 'group-hover/love:scale-110'}`}
            >
              <path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Text Info Section - Bottom */}
      <div
        className={`text-left ${
          isListLayout
            ? "p-4 sm:p-2 flex-1 min-w-0"
            : isGridCompact
              ? "px-0.5 pt-1 pb-1 sm:p-4 flex-1 flex flex-col"
              : "p-4"
        }`}
      >
        {/* Rating */}
        <div className="flex items-center gap-1 sm:gap-1.5 mb-2">
          <div className="flex items-center gap-0.5">
            {[...Array(5)].map((_, i) => {
              const currentRating = item.reviews > 0 ? Math.round(item.rating || 0) : 0;
              return (
                <span key={i} className={`text-[12px] ${i < currentRating ? "text-[#FFA645]" : "text-[#9CA3AF]"}`}>
                  ★
                </span>
              );
            })}
          </div>
          <p className="text-[12px] font-bold text-dark">{item.reviews > 0 ? (item.rating || 0) : 0}</p>
          <p className="text-[12px] text-gray-400">({item.reviews || 0})</p>
        </div>

        {/* Title */}
        <h3
          className={`font-semibold text-dark mb-2 line-clamp-2 ${
            isGridCompact
              ? "text-[16px] sm:text-[21px] leading-snug sm:leading-tight min-h-[2.75rem] sm:min-h-[3rem]"
              : "text-[21px] leading-tight min-h-[3rem]"
          }`}
        >
          <Link href={getProductPath(item.id, item.title)} onClick={() => handleProductDetails()} className="hover:text-blue transition-colors">
            {item.title}
          </Link>
        </h3>

        {/* Pricing */}
        <div className="flex flex-col gap-0.5 mb-3">
          <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0">
            <span
              className={`text-blue font-bold whitespace-nowrap ${
                isGridCompact ? "text-[17px] sm:text-[22px]" : "text-[22px]"
              }`}
            >
              {formatRupiah(kodiPrice)}
            </span>
            <span
              className={`text-blue font-semibold uppercase whitespace-nowrap ${
                isGridCompact ? "text-[11px] sm:text-[14px]" : "text-[14px]"
              }`}
            >
              / KODI
            </span>
          </div>
          <div
            className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 ${
              isGridCompact ? "text-[12px] sm:text-[14px]" : "text-[14px]"
            }`}
          >
            {item.price > item.discountedPrice && (
              <span className="text-[#212121] line-through decoration-1">{formatRupiah(item.price * KODI_SIZE)}</span>
            )}
            {item.price > item.discountedPrice && (
              <span className="text-green font-bold">Hemat {formatRupiah((item.price - item.discountedPrice) * KODI_SIZE)}/Kodi</span>
            )}
          </div>
        </div>

        {/* Variants Selection Labels */}
        <div className={`flex flex-col ${isGridCompact ? "gap-2.5 sm:gap-3 mb-3 sm:mb-4" : "gap-3 mb-4"}`}>
          {item.colors && item.colors.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-dark/70 uppercase tracking-wider shrink-0">WARNA</span>
              <div className={`flex flex-wrap items-center overflow-hidden ${isGridCompact ? "gap-1 sm:gap-1.5" : "gap-1.5"}`}>
                {item.colors.slice(0, 2).map((c, i) => (
                  <span
                    key={i}
                    className={`rounded-md bg-blue/5 font-bold text-blue border border-blue/20 capitalize ${
                      isGridCompact
                        ? "px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-[12px]"
                        : "px-2.5 py-1 text-[12px]"
                    }`}
                  >
                    {c}
                  </span>
                ))}
                {item.colors.length > 2 && (
                  <span className={`${isGridCompact ? "text-[11px] sm:text-[12px]" : "text-[12px]"} font-bold text-gray-400 self-center`}>
                    +{item.colors.length - 2}
                  </span>
                )}
              </div>
            </div>
          )}
          {item.gender && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-dark/70 uppercase tracking-wider shrink-0">GENDER</span>
              <span
                className={`rounded-md bg-blue/5 font-bold text-blue border border-blue/20 capitalize w-fit ${
                  isGridCompact
                    ? "px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-[12px]"
                    : "px-2.5 py-1 text-[12px]"
                }`}
              >
                {item.gender}
              </span>
            </div>
          )}
          {item.sizes && item.sizes.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-dark/70 uppercase tracking-wider shrink-0">UKURAN</span>
              <div className={`flex flex-wrap items-center ${isGridCompact ? "gap-1 sm:gap-1.5" : "gap-1.5"}`}>
                {item.sizes.slice(0, 4).map((s, i) => (
                  <span 
                    key={i} 
                    className={`rounded-md bg-blue/5 font-bold text-blue border border-blue/20 uppercase text-center hover:bg-blue/10 transition-all duration-200 ${
                      isGridCompact
                        ? "px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-[12px] min-w-[28px] sm:min-w-[36px]"
                        : "px-2.5 py-1 text-[11px] sm:text-[12px] min-w-[32px] sm:min-w-[36px]"
                    }`}
                  >
                    {s}
                  </span>
                ))}
                {item.sizes.length > 4 && (
                  <span className="text-[11px] sm:text-[12px] font-bold text-gray-400 self-center px-1">
                    +{item.sizes.length - 4}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Stock Badge */}
        <div className={`flex justify-start ${isGridCompact ? "mt-auto pt-2 sm:mt-4 sm:pt-0" : "mt-4"}`}>
          <span
            className={`inline-flex items-center rounded-full font-bold ${
              isGridCompact
                ? "px-3 py-1 sm:px-4 sm:py-1.5 text-[12px] sm:text-[14px]"
                : "px-4 py-1.5 text-[14px]"
            } ${item.stock && item.stock >= 20 ? 'bg-green/10 text-green' : 'bg-red/10 text-red'}`}
          >
            {item.stock && item.stock < 20 ? (item.stock === 0 ? 'Stok: 0 Kodi' : `Stok Terbatas: < 1 Kodi`) : `Stok: ${Math.floor((item.stock || 0) / 20)} Kodi`}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ProductItem;
