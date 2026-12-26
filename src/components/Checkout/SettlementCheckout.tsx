"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import Breadcrumb from "../Common/Breadcrumb";
import Skeleton from "../Common/Skeleton";
import BankTransferInfo from "../Common/BankTransferInfo";
import CameraProofCapture from "../Orders/CameraProofCapture";
import { supabase } from "@/lib/supabase";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { formatRupiah } from "@/utils/kodiPricing";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";
import {
  DP_FORFEITED_NOTICE,
  DP_POLICY_SHORT,
  DP_POLICY_TITLE,
  appendSettlementProofToNotes,
  getBookingDpState,
  stripSettlementMarker,
} from "@/lib/booking-dp";

const Login = dynamic(() => import("./Login"), { ssr: false });
const Shipping = dynamic(() => import("./Shipping"), { ssr: false });
const ShippingMethod = dynamic(() => import("./ShippingMethod"), {
  ssr: false,
});

interface SettlementCheckoutProps {
  orderId: string;
}

const ELIGIBLE_SETTLEMENT_STATUSES = new Set([
  "pending",
  "on-hold",
  "processing",
]);

function isAddressComplete(addr: any): boolean {
  return Boolean(
    addr &&
      addr.recipientName &&
      addr.streetAddress &&
      addr.kelurahan &&
      addr.kecamatan &&
      addr.kota &&
      addr.provinsi &&
      addr.kodePos &&
      addr.phone
  );
}

const SettlementCheckout = ({ orderId }: SettlementCheckoutProps) => {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const [order, setOrder] = useState<any>(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showLoginDropdown, setShowLoginDropdown] = useState(true);
  const [showShippingDropdown, setShowShippingDropdown] = useState(false);
  const [shippingAddress, setShippingAddress] = useState<any>(null);
  const [notes, setNotes] = useState("");

  const [shippingMethod, setShippingMethod] = useState("");
  const [courier, setCourier] = useState("");
  const [shippingService, setShippingService] = useState("");
  const [shippingCost, setShippingCost] = useState(0);
  const [loadingRates, setLoadingRates] = useState(false);
  const [showProofModal, setShowProofModal] = useState(false);

  useLockBodyScroll(showProofModal);

  useEffect(() => {
    if (!showProofModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowProofModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showProofModal]);

  useEffect(() => {
    let isMounted = true;
    const initUser = async () => {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();
      if (!isMounted) return;
      setUser(currentUser);
      setAuthReady(true);
    };
    initUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) setUser(session?.user ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setOrder(null);
      setLoadingOrder(false);
      return;
    }

    let isMounted = true;
    const loadOrder = async () => {
      setLoadingOrder(true);
      setLoadError(null);

      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!isMounted) return;

      if (error) {
        setLoadError("Gagal memuat data pesanan: " + error.message);
        setOrder(null);
      } else if (!data) {
        setLoadError(
          "Pesanan tidak ditemukan atau Anda tidak memiliki akses ke pesanan ini."
        );
        setOrder(null);
      } else {
        setOrder(data);
        setShippingAddress(data.shipping_address || null);
        setShowShippingDropdown(!isAddressComplete(data.shipping_address));
        setNotes(stripSettlementMarker(data.notes));
      }
      setLoadingOrder(false);
    };

    loadOrder();
    return () => {
      isMounted = false;
    };
  }, [authReady, user, orderId]);

  const orderItems = useMemo(
    () =>
      Array.isArray(order?.items)
        ? order.items
        : Array.isArray(order?.order_items)
        ? order.order_items
        : [],
    [order?.items, order?.order_items]
  );

  const shippingItems = useMemo(
    () =>
      orderItems.map((i: any) => ({
        id: i?.id ?? i?.product_id,
        quantity: Number(i?.quantity || 0),
        weight: i?.weight,
      })),
    [orderItems]
  );

  const totalWeightGrams = useMemo(() => {
    const sum = orderItems.reduce((acc: number, item: any) => {
      const qty = Math.max(0, Number(item?.quantity || 0));
      return acc + resolveProductUnitWeightGrams(item?.weight) * qty;
    }, 0);
    return sum > 0 ? sum : 1000;
  }, [orderItems]);

  const billableKg = Math.max(1, Math.ceil(totalWeightGrams / 1000));
  const dpState = getBookingDpState(order);
  const rawStatus = String(order?.status || "pending").toLowerCase();
  const shortOrderId = order?.id ? String(order.id).slice(-8).toUpperCase() : "";

  const existingShippingCost = Number(order?.shipping_cost || 0);
  const baseTotalAmount = Math.max(
    0,
    Number(order?.total_amount || 0) - existingShippingCost
  );
  const remainingProductAmount = Math.max(0, baseTotalAmount - dpState.dpAmount);
  const hasSelectedCourier = Boolean(shippingMethod && shippingMethod !== "free");
  const activeShippingCost = hasSelectedCourier ? shippingCost : 0;
  const totalSettlementAmount = remainingProductAmount + activeShippingCost;
  const newOrderTotal = baseTotalAmount + activeShippingCost;
  const formattedCourier = shippingService
    ? `${courier} (${shippingService})`
    : courier;
  const addressValid = isAddressComplete(shippingAddress);

  const handleConfirmSettlementOrder = () => {
    if (!order || !user) return;

    if (!addressValid) {
      toast.error("Silakan lengkapi alamat pengiriman Anda!");
      setShowShippingDropdown(true);
      return;
    }

    if (loadingRates) {
      toast.error("Tunggu perhitungan ongkir selesai.");
      return;
    }

    if (!hasSelectedCourier) {
      toast.error("Pilih kurir pengiriman terlebih dahulu.");
      return;
    }

    setShowProofModal(true);
  };

  const handleUploadSettlement = async (file: Blob) => {
    if (!order || !user) return;

    if (!addressValid) {
      toast.error("Silakan lengkapi alamat pengiriman terlebih dahulu!");
      setShowShippingDropdown(true);
      throw new Error("Alamat pengiriman belum lengkap");
    }

    if (!hasSelectedCourier) {
      toast.error("Pilih kurir pengiriman terlebih dahulu.");
      throw new Error("Kurir pengiriman belum dipilih");
    }

    if (loadingRates) {
      toast.error("Tunggu perhitungan ongkir selesai.");
      throw new Error("Ongkir sedang dihitung");
    }

    const loadingToast = toast.loading("Mengunggah bukti pelunasan...");
    try {
      const contentType = file.type || "image/webp";
      const fileExt =
        contentType === "image/png"
          ? "png"
          : contentType === "image/jpeg"
          ? "jpg"
          : "webp";
      const fileName = `settlement-proofs/${order.id}-${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from("payment-proofs")
        .upload(fileName, file, { contentType });

      if (error) throw error;

      const {
        data: { publicUrl },
      } = supabase.storage.from("payment-proofs").getPublicUrl(data.path);

      const updatedNotes = appendSettlementProofToNotes(notes, publicUrl);
      const updatedPayload = {
        notes: updatedNotes,
        shipping_method: shippingMethod,
        shipping_cost: activeShippingCost,
        courier: formattedCourier,
        total_amount: newOrderTotal,
        shipping_address: shippingAddress,
      };

      const { error: updateError } = await supabase
        .from("orders")
        .update(updatedPayload)
        .eq("id", order.id)
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      try {
        sessionStorage.removeItem(`orders_list_cache_v1_${user.id}`);
      } catch {
        // Ignore storage errors
      }

      toast.success("Bukti pelunasan & kurir berhasil disimpan!", {
        id: loadingToast,
      });
      setShowProofModal(false);
      router.push(
        rawStatus === "processing"
          ? `/transactions?status=processing&id=${order.id}`
          : `/transactions?status=${rawStatus}`
      );
    } catch (err: any) {
      toast.error(
        "Gagal mengunggah: " + (err?.message || "Terjadi kesalahan"),
        { id: loadingToast }
      );
      throw err;
    }
  };

  if (!authReady || loadingOrder) {
    return (
      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0 py-10 lg:py-20 flex flex-col gap-6">
        <Skeleton className="w-1/3 h-8 mb-4" />
        <div className="flex flex-col lg:flex-row gap-7.5">
          <Skeleton className="w-full lg:w-2/3 h-96" />
          <Skeleton className="w-full lg:w-1/3 h-96" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Breadcrumb
          title="Pelunasan Pesanan"
          pages={["Transaksi", "Pelunasan"]}
        />
        <section className="overflow-hidden pt-[10px] pb-16 lg:py-16 bg-white">
          <div className="max-w-[670px] w-full mx-auto px-4 sm:px-8">
            <div className="rounded-xl border border-blue/20 bg-blue/5 p-5 mb-5">
              <p className="text-sm font-bold text-dark">
                Masuk untuk melanjutkan pelunasan pesanan
              </p>
              <p className="text-xs text-dark-4 mt-1">
                Silakan masuk menggunakan akun yang membuat pesanan Pre-Order
                ini agar kami dapat memuat rincian sisa pembayaran Anda.
              </p>
            </div>
            <Login
              isOpen={showLoginDropdown}
              setIsOpen={setShowLoginDropdown}
            />
          </div>
        </section>
      </>
    );
  }

  if (loadError || !order) {
    return (
      <>
        <Breadcrumb
          title="Pelunasan Pesanan"
          pages={["Transaksi", "Pelunasan"]}
        />
        <section className="overflow-hidden py-16 bg-white">
          <div className="max-w-[560px] w-full mx-auto px-4 text-center">
            <div className="bg-white shadow-1 rounded-[16px] border border-gray-2 p-8 space-y-4">
              <h2 className="text-xl font-bold text-dark">
                Pesanan tidak dapat dibuka
              </h2>
              <p className="text-sm text-dark-4">
                {loadError || "Data pesanan tidak ditemukan."}
              </p>
              <Link
                href="/transactions"
                className="inline-flex items-center justify-center py-3 px-7 rounded-lg bg-blue text-white text-sm font-bold hover:bg-blue-dark transition-all"
              >
                ← Kembali ke Transaksi
              </Link>
            </div>
          </div>
        </section>
      </>
    );
  }

  if (dpState.settlementProofUrl) {
    return (
      <>
        <Breadcrumb
          title="Pelunasan Pesanan"
          pages={["Transaksi", "Pelunasan"]}
        />
        <section className="overflow-hidden py-12 lg:py-16 bg-white">
          <div className="max-w-[640px] w-full mx-auto px-4">
            <div className="bg-white shadow-1 rounded-[16px] border border-gray-2 p-6 sm:p-8 space-y-5">
              <div className="rounded-xl border border-green/20 bg-green/5 p-4 text-sm text-green font-semibold">
                ✓ Bukti pelunasan untuk pesanan #{shortOrderId} sudah dikirim
                dan sedang menunggu verifikasi admin.
              </div>
              <div className="overflow-hidden rounded-xl border border-gray-2 bg-gray-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={dpState.settlementProofUrl}
                  alt="Bukti Pelunasan"
                  className="w-full h-auto max-h-[380px] object-contain mx-auto"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={dpState.settlementProofUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center py-3 px-5 rounded-lg bg-blue/10 text-blue text-sm font-bold hover:bg-blue hover:text-white transition-all"
                >
                  Lihat Bukti Penuh →
                </a>
                <Link
                  href="/transactions"
                  className="flex-1 inline-flex items-center justify-center py-3 px-5 rounded-lg bg-blue text-white text-sm font-bold hover:bg-blue-dark transition-all"
                >
                  Kembali ke Transaksi
                </Link>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  if (
    !dpState.isDpBooking ||
    !dpState.isDpPaid ||
    dpState.isForfeited ||
    !ELIGIBLE_SETTLEMENT_STATUSES.has(rawStatus)
  ) {
    const noticeTitle = dpState.isForfeited
      ? "Batas Waktu Pelunasan Terlewati"
      : !dpState.isDpBooking
      ? "Pesanan Ini Bukan Pelunasan DP"
      : !dpState.isDpPaid
      ? "Bukti DP Belum Diunggah"
      : "Pesanan Tidak Memerlukan Pelunasan";
    const noticeMessage = dpState.isForfeited
      ? DP_FORFEITED_NOTICE
      : !dpState.isDpBooking
      ? "Pesanan ini tidak memiliki sisa pembayaran Pre-Order DP."
      : !dpState.isDpPaid
      ? "Silakan unggah bukti pembayaran DP terlebih dahulu di halaman transaksi sebelum melakukan pelunasan sisa."
      : "Status pesanan ini sudah tidak berada dalam tahap pelunasan sisa pembayaran.";

    return (
      <>
        <Breadcrumb
          title="Pelunasan Pesanan"
          pages={["Transaksi", "Pelunasan"]}
        />
        <section className="overflow-hidden py-16 bg-white">
          <div className="max-w-[560px] w-full mx-auto px-4 text-center">
            <div className="bg-white shadow-1 rounded-[16px] border border-gray-2 p-8 space-y-4">
              <div
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                  dpState.isForfeited
                    ? "bg-red/10 text-red"
                    : "bg-orange/10 text-orange"
                }`}
              >
                Pesanan #{shortOrderId}
              </div>
              <h2 className="text-xl font-bold text-dark">{noticeTitle}</h2>
              <p className="text-sm text-dark-4 leading-relaxed">
                {noticeMessage}
              </p>
              <Link
                href={`/transactions?id=${order.id}`}
                className="inline-flex items-center justify-center py-3 px-7 rounded-lg bg-blue text-white text-sm font-bold hover:bg-blue-dark transition-all"
              >
                ← Kembali ke Transaksi
              </Link>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <Breadcrumb
        title="Pelunasan Pesanan"
        pages={["Transaksi", "Pelunasan"]}
      />

      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-16 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          {/* Header Strip */}
          <div className="mb-7.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] border border-blue/20 bg-blue/5 px-5 py-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-blue">
                  Pelunasan Pre-Order #{shortOrderId}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-blue border border-blue/20">
                  ✓ Sudah DP{dpState.dpPercentLabel ? ` ${dpState.dpPercentLabel}` : ""}
                </span>
                {dpState.dueDateShort && (
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      dpState.isNearDue
                        ? "bg-orange/10 text-orange border-orange/20"
                        : "bg-white text-dark-3 border-gray-3"
                    }`}
                  >
                    Jatuh Tempo: {dpState.dueDateShort}
                    {dpState.daysLeft !== null && dpState.daysLeft >= 0
                      ? ` (sisa ${dpState.daysLeft} hari)`
                      : ""}
                  </span>
                )}
              </div>
              {order.booking_period && (
                <p className="text-xs text-dark-4">
                  Jadwal Pengiriman:{" "}
                  <span className="font-semibold text-dark">
                    {order.booking_period}
                  </span>
                </p>
              )}
            </div>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue hover:underline shrink-0"
            >
              ← Kembali ke Transaksi
            </Link>
          </div>

          <div className="flex flex-col lg:flex-row gap-7.5 xl:gap-11">
            {/* Checkout Left */}
            <div className="lg:max-w-[670px] w-full">
              {/* Order Summary Items */}
              <div className="bg-white shadow-1 rounded-[10px] overflow-hidden">
                <div className="flex items-center justify-between border-b border-gray-3 py-5 px-4 sm:px-8.5">
                  <div className="flex items-center gap-4 text-dark">
                    <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0 shadow-sm border border-blue/5">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                        <line x1="3" y1="6" x2="21" y2="6" />
                        <path d="M16 10a4 4 0 0 1-8 0" />
                      </svg>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em] leading-none mb-1.5">
                        Rincian Barang
                      </span>
                      <span className="font-medium text-[18px] sm:text-xl">
                        Pesanan #{shortOrderId}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-dark-4 whitespace-nowrap">
                    {billableKg} Kg
                  </span>
                </div>

                <div className="px-4 sm:px-8.5 py-2">
                  {orderItems.map((item: any, idx: number) => {
                    const itemName =
                      item.title || item.product_name || item.name || "Produk";
                    const itemImg =
                      item.image_url ||
                      item.imgs?.thumbnails?.[0] ||
                      item.imgs?.previews?.[0];
                    const unitPrice = Number(
                      item.discountedPrice ?? item.price ?? 0
                    );
                    const qty = Number(item.quantity || 1);
                    const isWholesale = qty >= 20 && qty % 20 === 0;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center justify-between gap-4 py-4 ${
                          idx < orderItems.length - 1
                            ? "border-b border-gray-3"
                            : ""
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {itemImg && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={itemImg}
                              alt={itemName}
                              className="w-12 h-12 rounded-lg object-cover border border-gray-2 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-dark font-medium truncate">
                              {itemName}
                            </p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-xs bg-gray-2 text-dark-4 px-2 py-0.5 rounded">
                                {qty >= 20
                                  ? `${(qty / 20).toLocaleString("id-ID")} Kodi (${qty.toLocaleString("id-ID")} Unit)`
                                  : `${qty.toLocaleString("id-ID")} Unit`}
                              </span>
                              {(item.color || item.sleeve || item.size) && (
                                <span className="text-[10px] font-bold text-blue bg-blue/5 px-2 py-0.5 rounded uppercase tracking-wider border border-blue/10">
                                  {[item.color, item.size, item.sleeve]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-dark font-bold">
                            {formatRupiah(unitPrice * qty)}
                          </p>
                          {isWholesale && (
                            <p className="text-[10px] text-[#3C50E0] font-bold">
                              {formatRupiah(unitPrice * 20)} / kodi
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* DP Policy Footer */}
                <div className="px-4 sm:px-8.5 py-4 bg-orange/5">
                  <p className="text-xs font-bold text-orange mb-1">
                    ⚠ {DP_POLICY_TITLE}
                    {dpState.dueDateLong
                      ? ` (Jatuh Tempo: ${dpState.dueDateLong})`
                      : ""}
                  </p>
                  <p className="text-xs text-dark-4 leading-relaxed">
                    {DP_POLICY_SHORT}
                  </p>
                </div>
              </div>

              {/* Shipping Address (single card: preview with "Ubah Alamat" or editable form) */}
              {shippingAddress?.streetAddress && !showShippingDropdown ? (
                <div className="bg-white shadow-1 rounded-[10px] mt-7.5 p-5 sm:px-8.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 border border-gray-2">
                  <div className="text-sm text-dark leading-relaxed">
                    <p className="text-[11px] font-black text-blue uppercase tracking-[0.15em] mb-1">
                      Tujuan Pengiriman Saat Ini
                    </p>
                    <p className="font-bold">
                      {shippingAddress.recipientName}
                      {shippingAddress.phone ? ` (${shippingAddress.phone})` : ""}
                    </p>
                    <p className="text-dark-4 text-xs mt-0.5">
                      {[
                        shippingAddress.streetAddress,
                        shippingAddress.kelurahan,
                        shippingAddress.kecamatan,
                        shippingAddress.kota,
                        shippingAddress.provinsi,
                        shippingAddress.kodePos,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowShippingDropdown(true)}
                    className="text-xs font-bold text-blue hover:underline shrink-0 text-left sm:text-right"
                  >
                    Ubah Alamat
                  </button>
                </div>
              ) : (
                <Shipping
                  key={order.id}
                  initialAddress={shippingAddress || order.shipping_address}
                  onChange={(data) => setShippingAddress(data)}
                  isOpen={true}
                  setIsOpen={setShowShippingDropdown}
                />
              )}
            </div>

            {/* Checkout Right */}
            <div className="lg:max-w-[455px] w-full">
              {/* Courier Selection (open by default) */}
              <div className="[&>div]:mt-0">
                <ShippingMethod
                  isBooking={true}
                  defaultOpen={true}
                  totalWeight={totalWeightGrams}
                  items={shippingItems}
                  destination={shippingAddress}
                  onLoadingChange={setLoadingRates}
                  onShippingChange={(method, cost, courierLabel, service) => {
                    setShippingMethod(method);
                    setShippingCost(cost);
                    setCourier(courierLabel);
                    setShippingService(service || "");
                  }}
                />
              </div>

              {/* Settlement Summary */}
              <div className="bg-white shadow-1 rounded-[10px] mt-7.5 overflow-hidden border border-gray-2">
                <div className="py-5 px-4 sm:px-8.5 border-b border-gray-3 flex items-center gap-4">
                  <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0 shadow-sm border border-blue/5">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                      <line x1="1" y1="10" x2="23" y2="10" />
                    </svg>
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em] leading-none mb-1.5">
                      Ringkasan Biaya
                    </span>
                    <span className="font-medium text-[18px] sm:text-xl">
                      Total Pelunasan
                    </span>
                  </div>
                </div>
                <div className="p-4 sm:p-8.5 space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-dark-4">Total Produk</span>
                    <span className="font-semibold text-dark">
                      {formatRupiah(baseTotalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-4">
                      DP Dibayar{" "}
                      {dpState.dpPercentLabel
                        ? `(${dpState.dpPercentLabel})`
                        : ""}
                    </span>
                    <span className="font-semibold text-green">
                      - {formatRupiah(dpState.dpAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-4">
                      Ongkos Kirim{" "}
                      {hasSelectedCourier && formattedCourier
                        ? `(${formattedCourier})`
                        : ""}
                    </span>
                    <span className="font-semibold text-dark">
                      {loadingRates
                        ? "Menghitung..."
                        : hasSelectedCourier
                        ? formatRupiah(activeShippingCost)
                        : "Pilih kurir"}
                    </span>
                  </div>
                  <div className="flex justify-between pt-3 border-t border-gray-3 text-base">
                    <span className="font-bold text-dark">
                      Total Transfer Pelunasan
                    </span>
                    <span className="font-black text-blue">
                      {loadingRates
                        ? "Menghitung..."
                        : formatRupiah(totalSettlementAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Order Notes */}
              <div className="bg-white shadow-1 rounded-[10px] overflow-hidden mt-7.5 border border-gray-2">
                <div className="py-5 px-4 sm:px-8.5 border-b border-gray-3 flex items-center gap-4">
                  <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0 shadow-sm border border-blue/5">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em] leading-none mb-1.5">
                      Informasi Tambahan
                    </span>
                    <span className="font-medium text-[18px] sm:text-xl">
                      Catatan Lainnya
                    </span>
                  </div>
                </div>
                <div className="p-4 sm:p-8.5">
                  <textarea
                    name="settlementNotes"
                    id="settlementNotes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan tentang pesanan atau pengiriman Anda."
                    className="rounded-md border border-gray-3 bg-gray-1 placeholder:text-dark-5 w-full p-4 outline-none duration-200 focus:border-transparent focus:shadow-input focus:ring-2 focus:ring-blue/20"
                  ></textarea>
                </div>
              </div>

              {/* Payment Method Info (without camera capture before confirmation) */}
              <div className="bg-white shadow-1 rounded-[10px] mt-7.5 p-4 sm:p-8.5 border border-gray-2 space-y-4">
                <div>
                  <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em]">
                    Metode Pembayaran
                  </span>
                  <h3 className="font-medium text-[18px] sm:text-xl text-dark mt-0.5">
                    Transfer Bank Langsung
                  </h3>
                </div>

                <BankTransferInfo compact />

                <div className="rounded-xl bg-orange/5 border border-orange/20 p-3 text-xs text-dark-3 leading-relaxed">
                  <strong className="text-orange">⚠ Info:</strong> Klik{" "}
                  <strong className="text-dark">Konfirmasi Pesanan</strong> di
                  bawah terlebih dahulu untuk mengambil foto bukti transfer
                  pelunasan sebesar{" "}
                  <strong className="text-dark">
                    {loadingRates
                      ? "..."
                      : formatRupiah(totalSettlementAmount)}
                  </strong>
                  .
                </div>
              </div>

              {/* Confirm Order Button */}
              <button
                type="button"
                disabled={loadingRates}
                onClick={handleConfirmSettlementOrder}
                className={`w-full flex items-center justify-center gap-2 font-bold text-white py-4 px-6 rounded-lg ease-out duration-200 mt-7.5 shadow-lg uppercase tracking-wider ${
                  loadingRates
                    ? "bg-gray-4 cursor-not-allowed opacity-70"
                    : "bg-blue hover:bg-blue-dark active:scale-95"
                }`}
              >
                {loadingRates
                  ? "Menghitung Ongkir..."
                  : "Konfirmasi Pesanan"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Proof Upload Modal (opens after clicking Konfirmasi Pesanan) */}
      {showProofModal && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#000]/50 backdrop-blur-[2px] p-3 sm:p-6 overscroll-contain"
          onClick={() => setShowProofModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="shadow-7 relative w-full max-w-[600px] max-h-[90dvh] rounded-[16px] bg-white flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-gray-2 shrink-0 bg-white">
              <h3 className="text-base sm:text-lg font-bold text-dark">
                Bukti Pembayaran Pelunasan
              </h3>
              <button
                type="button"
                onClick={() => setShowProofModal(false)}
                aria-label="Tutup modal"
                className="text-body flex h-9 w-9 items-center justify-center rounded-full bg-gray-1 hover:bg-gray-2 hover:text-dark transition-colors"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 25 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M12.9983 10.586L17.9483 5.63603L19.3623 7.05003L14.4123 12L19.3623 16.95L17.9483 18.364L12.9983 13.414L8.04828 18.364L6.63428 16.95L11.5843 12L6.63428 7.05003L8.04828 5.63603L12.9983 10.586Z"
                    fill="currentColor"
                  ></path>
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
              <div className="rounded-xl border border-blue/20 bg-blue/5 p-4 space-y-1.5 text-sm">
                <p className="text-xs font-black uppercase tracking-wider text-blue">
                  Pesanan #{shortOrderId}
                </p>
                <div className="flex justify-between">
                  <span className="text-dark-4">Kurir</span>
                  <span className="font-semibold text-dark">
                    {formattedCourier}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dark-4">Ongkos Kirim</span>
                  <span className="font-semibold text-dark">
                    {formatRupiah(activeShippingCost)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-blue/10 text-base">
                  <span className="font-bold text-dark">
                    Total Transfer Pelunasan
                  </span>
                  <span className="font-black text-blue">
                    {formatRupiah(totalSettlementAmount)}
                  </span>
                </div>
              </div>

              <BankTransferInfo compact />

              <div className="rounded-xl bg-red/5 border-2 border-red/30 p-4 text-xs text-dark-3 leading-relaxed">
                <p className="font-black text-red uppercase tracking-tight mb-1">
                  Wajib foto bukti transfer pelunasan
                </p>
                <p>
                  Transfer tepat sebesar{" "}
                  <strong className="text-dark">
                    {formatRupiah(totalSettlementAmount)}
                  </strong>{" "}
                  (sudah termasuk ongkir {formattedCourier}) ke rekening di
                  atas, lalu ambil foto bukti transfer menggunakan kamera.
                </p>
              </div>

              <CameraProofCapture
                onUpload={handleUploadSettlement}
                confirmButtonText="Kirim Bukti Pelunasan"
                previewAlt="Preview Bukti Pelunasan"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SettlementCheckout;
