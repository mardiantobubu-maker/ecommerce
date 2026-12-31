"use client";
import { selectTotalKodi, selectTotalPrice, selectTotalWeight } from "@/redux/features/cart-slice";
import { formatRupiah, getKodiDiscount } from "@/utils/kodiPricing";
import { calculateCouponDiscount } from "@/lib/coupon";
import React from "react";
import { useAppSelector } from "@/redux/store";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import toast from "react-hot-toast";

const OrderSummary = ({ appliedCoupon, appliedCode }: any) => {
  const router = useRouter();
  const totalPrice = useAppSelector(selectTotalPrice);
  const totalKodi = useAppSelector(selectTotalKodi);
  const totalWeight = useAppSelector(selectTotalWeight);
  const cartItems = useAppSelector((state) => state.cartReducer.items);
  const isCartEmpty = cartItems.length === 0 || totalPrice <= 0;
  
  const discountInfo = getKodiDiscount(totalKodi);
  const subtotalBeforeDiscount = totalPrice / (1 - (discountInfo?.discount || 0));
  const couponDiscount = calculateCouponDiscount(appliedCoupon, totalPrice);
  const finalTotal = Math.max(0, totalPrice - couponDiscount);

  return (
    <div className="w-full lg:max-w-[445px]">
      <div className="bg-white rounded-[10px] shadow-1 p-8">
        <h3 className="font-semibold text-dark text-xl mb-6">Ringkasan Pesanan</h3>

        <div className="space-y-4 mb-7.5 pb-7.5 border-b border-gray-3">
          <div className="flex items-center justify-between">
            <span className="text-dark-4 font-medium">Total Pesanan</span>
            <span className="text-dark font-bold">{totalKodi} Kodi</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-dark-4">Subtotal</span>
            <span className="text-dark font-medium">{formatRupiah(subtotalBeforeDiscount)}</span>
          </div>
          
          {discountInfo && (
            <div className="flex items-center justify-between text-orange">
              <span className="text-sm font-medium">Diskon Grosir ({discountInfo.label.split("→")[1].trim()})</span>
              <span className="font-medium">-{formatRupiah(subtotalBeforeDiscount * discountInfo.discount)}</span>
            </div>
          )}

          {couponDiscount > 0 && appliedCoupon && (
            <div className="flex items-center justify-between text-green">
              <span className="text-sm font-medium">Kupon ({appliedCode})</span>
              <span className="font-medium">
                {appliedCoupon.discount_type === "percentage"
                  ? `-${appliedCoupon.discount_value}%`
                  : `-${formatRupiah(couponDiscount)}`}
              </span>
            </div>
          )}
          
          <div className="flex items-center justify-between">
            <span className="text-dark-4">Estimasi Berat</span>
            <span className="text-dark font-medium">
              {totalWeight > 0
                ? `${Math.max(1, Math.ceil(totalWeight / 1000))} Kg (${(totalWeight / 1000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} Kg)`
                : "0 Kg"}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-dark-4">Ongkos Kirim</span>
            <span className="text-blue text-sm font-medium">Dihitung saat checkout</span>
          </div>
        </div>

        <div className="flex items-center justify-between mb-9">
          <span className="text-xl font-bold text-dark">Total Akhir</span>
          <span className="text-2xl font-bold text-blue">{formatRupiah(finalTotal)}</span>
        </div>

        <button
          type="button"
          disabled={isCartEmpty}
          onClick={async () => {
            if (isCartEmpty) return;
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
              toast.success("Silakan masuk atau daftar sekarang terlebih dahulu untuk melanjutkan pembelian.");
              router.push("/signin");
              return;
            }
            router.push("/checkout");
          }}
          className={`w-full flex justify-center font-bold py-4 rounded-md transition-all uppercase tracking-wide ${
            isCartEmpty
              ? "bg-gray-2 text-gray-5 border border-gray-3 cursor-not-allowed shadow-none"
              : "text-white bg-blue hover:bg-blue-dark shadow-md"
          }`}
        >
          Lanjut ke Pembayaran
        </button>
        

      </div>
    </div>
  );
};

export default OrderSummary;
