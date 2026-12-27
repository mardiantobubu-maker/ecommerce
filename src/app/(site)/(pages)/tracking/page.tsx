"use client";
import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Breadcrumb from "@/components/Common/Breadcrumb";
import CameraProofCapture from "@/components/Orders/CameraProofCapture";
import Link from "next/link";
import { Suspense } from "react";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import {
  COURIER_OPTIONS,
  CourierTrackingResult,
  getCourierTrackingUrl,
  validateTrackingNumberFormat,
} from "@/lib/courier-tracking";
import { STORE_PICKUP_LOCATION, isCodOrder } from "@/lib/store-location";
import { normalizeImageSrc } from "@/lib/image-url";

const compressReceiptImage = (file: Blob): Promise<Blob> =>
  new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(file);
      return;
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        "image/webp",
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });

const TrackingContent = () => {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id");
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [isRatingOpen, setIsRatingOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);

  const [returnRequest, setReturnRequest] = useState<any>(null);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("Barang tidak sesuai");
  const [returnDetail, setReturnDetail] = useState("");
  const [returnPhotoBlob, setReturnPhotoBlob] = useState<Blob | null>(null);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnCourier, setReturnCourier] = useState("");
  const [returnTrackingNumber, setReturnTrackingNumber] = useState("");
  const [returnReceiptFile, setReturnReceiptFile] = useState<Blob | null>(null);
  const [isSubmittingReturnShipping, setIsSubmittingReturnShipping] = useState(false);
  const [isReturnShippingModalOpen, setIsReturnShippingModalOpen] = useState(false);
  const [returnLiveTracking, setReturnLiveTracking] =
    useState<CourierTrackingResult | null>(null);
  const [loadingReturnTracking, setLoadingReturnTracking] = useState(false);
  const [orderLiveTracking, setOrderLiveTracking] =
    useState<CourierTrackingResult | null>(null);
  const [loadingOrderTracking, setLoadingOrderTracking] = useState(false);

  const handleTrackOrderCourier = async (
    courierName: string | null | undefined,
    awb: string,
    phone?: string | null
  ) => {
    if (!awb.trim()) return;
    setLoadingOrderTracking(true);
    try {
      const params = new URLSearchParams({
        courier: courierName || "",
        awb: awb.trim(),
      });
      if (phone) {
        params.set("last_phone_number", phone);
      }
      const res = await fetch(`/api/shipping/track?${params.toString()}`, {
        cache: "no-store",
      });
      const data: CourierTrackingResult = await res.json();
      setOrderLiveTracking(data);
    } catch {
      const toast = (await import("react-hot-toast")).default;
      toast.error("Gagal menghubungi API kurir");
    } finally {
      setLoadingOrderTracking(false);
    }
  };

  const handleTrackReturnCourier = async (
    courierName: string | null | undefined,
    awb: string
  ) => {
    setLoadingReturnTracking(true);
    try {
      const res = await fetch(
        `/api/shipping/track?courier=${encodeURIComponent(
          courierName || ""
        )}&awb=${encodeURIComponent(awb)}`,
        { cache: "no-store" }
      );
      const data: CourierTrackingResult = await res.json();
      setReturnLiveTracking(data);
    } catch {
      const toast = (await import("react-hot-toast")).default;
      toast.error("Gagal menghubungi API kurir");
    } finally {
      setLoadingReturnTracking(false);
    }
  };

  useLockBodyScroll(isReturnModalOpen || isReturnShippingModalOpen || isRatingOpen);

  useEffect(() => {
    if (!isReturnShippingModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmittingReturnShipping) {
        setIsReturnShippingModalOpen(false);
        setReturnReceiptFile(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isReturnShippingModalOpen, isSubmittingReturnShipping]);

  useEffect(() => {
    let isMounted = true;

    const fetchOrderSafe = async () => {
      if (!orderId) {
        if (isMounted) setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*), profiles(full_name)")
        .eq("id", orderId)
        .single();

      if (!isMounted) return;

      if (!error && data) {
        setOrder(data);
        if (data.tracking_number) {
          handleTrackOrderCourier(
            data.courier || data.shipping_method,
            data.tracking_number,
            data.shipping_address?.phone
          );
        }
        try {
          const returnRes = await fetch(
            `/api/orders/return?orderId=${encodeURIComponent(orderId)}`,
            { cache: "no-store" }
          );
          if (returnRes.ok && isMounted) {
            const returnJson = await returnRes.json();
            const reqData = returnJson.returnRequest || null;
            setReturnRequest(reqData);
            if (reqData) {
              setReturnCourier(reqData.return_courier || "");
              setReturnTrackingNumber(reqData.return_tracking_number || "");
            }
          }
        } catch {
          // Ignore return lookup error so tracking page remains usable
        }
      }
      setLoading(false);
    };

    fetchOrderSafe();

    // Realtime updates
    const channel = supabase
      .channel(`tracking_${orderId}_v2`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          if (isMounted) {
            setOrder((prev: any) => ({ ...prev, ...payload.new }));
          }
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  const handleRatingSubmit = async () => {
    setIsSubmittingRating(true);
    try {
      const { error } = await supabase.from('testimonials').insert([{
        name: order.profiles?.full_name || "Pelanggan",
        role: "Pembeli Seragam",
        comment: comment || "Pesanan telah diterima dengan baik.",
        rating: rating,
        image_url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100"
      }]);

      if (error) throw error;
      
      const toast = (await import("react-hot-toast")).default;
      toast.success("Terima kasih atas penilaian Anda!");
      setIsRatingOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const toast = (await import("react-hot-toast")).default;

    if (!returnReason.trim()) {
      toast.error("Pilih atau isi alasan pengembalian barang");
      return;
    }

    if (!returnPhotoBlob) {
      toast.error("Wajib ambil foto bukti barang langsung dari kamera");
      return;
    }

    setIsSubmittingReturn(true);
    try {
      const formData = new FormData();
      formData.append("orderId", order.id);
      formData.append("reason", returnReason.trim());
      formData.append("detail", returnDetail.trim());
      const photoExt = returnPhotoBlob.type === "image/png" ? "png" : returnPhotoBlob.type === "image/jpeg" ? "jpg" : "webp";
      formData.append("photo", returnPhotoBlob, `return-${order.id}.${photoExt}`);

      const response = await fetch("/api/orders/return", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Gagal mengajukan pengembalian barang");
      }

      setReturnRequest(result.returnRequest);
      setIsReturnModalOpen(false);
      setReturnDetail("");
      setReturnPhotoBlob(null);
      toast.success("Pengajuan pengembalian & foto bukti berhasil dikirim ke Admin!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengajukan pengembalian barang");
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const handleReturnShippingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const toast = (await import("react-hot-toast")).default;

    const rawTracking = returnTrackingNumber.trim();
    if (!rawTracking && !returnReceiptFile) {
      toast.error("Isi nomor resi atau ambil foto bukti resi pakai kamera");
      return;
    }

    let normalizedTracking = "";
    if (rawTracking) {
      const formatCheck = validateTrackingNumberFormat(rawTracking);
      if (!formatCheck.valid) {
        toast.error(formatCheck.error || "Format nomor resi tidak valid.");
        return;
      }
      normalizedTracking = formatCheck.normalized;
    }

    setIsSubmittingReturnShipping(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      const formData = new FormData();
      formData.append("orderId", order.id);
      formData.append("return_courier", returnCourier.trim());
      formData.append("return_tracking_number", normalizedTracking);
      if (returnReceiptFile) {
        const compressed = await compressReceiptImage(returnReceiptFile);
        const receiptExt = compressed.type === "image/png" ? "png" : compressed.type === "image/jpeg" ? "jpg" : "webp";
        formData.append("receipt", compressed, `return-receipt.${receiptExt}`);
      }

      const response = await fetch("/api/orders/return", {
        method: "PATCH",
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
        body: formData,
      });

      const rawText = await response.text();
      let result: any = {};
      try {
        result = rawText ? JSON.parse(rawText) : {};
      } catch {
        result = { error: rawText };
      }
      if (!response.ok) {
        throw new Error(
          result.error || "Gagal menyimpan nomor resi pengembalian"
        );
      }

      setReturnRequest(result.returnRequest);
      setReturnCourier(result.returnRequest?.return_courier || "");
      setReturnTrackingNumber(
        result.returnRequest?.return_tracking_number || ""
      );
      setReturnReceiptFile(null);
      setIsReturnShippingModalOpen(false);
      toast.success("Nomor resi & foto bukti pengembalian berhasil dikirim!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengirim nomor resi pengembalian");
    } finally {
      setIsSubmittingReturnShipping(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-white pb-24">
        <Breadcrumb title="Lacak Pengiriman" pages={["Transaksi", "Lacak"]} />
        <div className="max-w-[600px] mx-auto px-4 py-20 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue mx-auto"></div>
          <p className="text-sm text-dark-4 mt-4">Memuat data pengiriman...</p>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-screen bg-white pb-24">
        <Breadcrumb title="Lacak Pengiriman" pages={["Transaksi", "Lacak"]} />
        <div className="max-w-[600px] mx-auto px-4 py-20 text-center">
          <div className="w-20 h-20 bg-gray-1 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#AAB4C8" strokeWidth="1.5">
              <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-dark mb-2">Pesanan tidak ditemukan</h3>
          <p className="text-dark-4 mb-6">Data pesanan tidak tersedia atau ID tidak valid.</p>
          <Link href="/transactions" className="inline-flex items-center gap-2 py-3 px-8 bg-blue text-white font-bold rounded-full hover:bg-blue-dark transition-all">
            ← Kembali ke Transaksi
          </Link>
        </div>
      </main>
    );
  }

  const formattedDate = order.created_at
    ? new Date(order.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "-";

  const formattedTotal = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(order.total_amount || 0));

  const items =
    (Array.isArray(order.items) && order.items.length > 0
      ? order.items
      : order.order_items) || [];

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) + 
           " · " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };

  const statusOrder = ["pending", "processing", "shipping", "delivered"];
  const currentIdx = statusOrder.indexOf(order.status);

  const isPickup = order.shipping_method === "free";
  const isCod = isCodOrder(order.payment_method);
  const isProcessing = String(order.status || "").toLowerCase() === "processing";

  const statusSteps = [
    { 
      key: "pending", label: "Pesanan Dibuat", 
      desc: "Pesanan telah diterima dan menunggu konfirmasi",
      time: order.created_at ? formatDateTime(order.created_at) : ""
    },
    { 
      key: "processing", label: "Diproses", 
      desc: "Pesanan sedang diproses dan disiapkan",
      time: currentIdx >= 1 && order.updated_at ? formatDateTime(order.updated_at) : ""
    },
    { 
      key: "shipping", label: isPickup ? "Siap Diambil" : "Dikirim", 
      desc: isPickup ? "Pesanan siap diambil di lokasi produksi" : (order.tracking_number ? `No. Resi: ${order.tracking_number}` : "Pesanan dalam perjalanan"),
      time: currentIdx >= 2 && order.updated_at ? formatDateTime(order.updated_at) : ""
    },
    { 
      key: "delivered", label: "Selesai", 
      desc: isPickup ? "Pesanan telah diambil oleh pembeli" : "Pesanan telah tiba di tujuan",
      time: currentIdx >= 3 && order.updated_at ? formatDateTime(order.updated_at) : ""
    },
  ];

  const stepIcons: Record<string, (color: string) => React.ReactNode> = {
    pending: (color) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
    processing: (color) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v4" /><path d="M12 18v4" /><path d="M4.93 4.93l2.83 2.83" /><path d="M16.24 16.24l2.83 2.83" /><path d="M2 12h4" /><path d="M18 12h4" /><path d="M4.93 19.07l2.83-2.83" /><path d="M16.24 7.76l2.83-2.83" />
      </svg>
    ),
    shipping: (color) => isPickup ? (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ) : (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    ),
    delivered: (color) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
  };

  const orderCourierLabel = order.courier || order.shipping_method || "";
  const officialCourierUrl = order.tracking_number
    ? getCourierTrackingUrl(orderCourierLabel, order.tracking_number)
    : "";

  return (
    <main className="min-h-screen bg-[#f1f5f9] pb-24">
      <Breadcrumb title="Lacak Pengiriman" pages={["Transaksi", "Lacak"]} />

      <div className="max-w-[600px] mx-auto px-4 py-6">
        {/* Header Order Card */}
        <div className="bg-white rounded-[24px] shadow-xl shadow-blue/5 border border-gray-2 p-6 mb-6">
          <div className="flex justify-between items-start mb-6">
            <div>
              <p className="text-[10px] font-black text-dark-4 uppercase tracking-[0.2em] mb-2">ID Pesanan</p>
              <h2 className="text-2xl font-black text-[#212121]">#{order.id.slice(-8).toUpperCase()}</h2>
            </div>
            <div className={`py-2 px-5 rounded-full text-[10px] font-black uppercase tracking-widest text-white shadow-lg ${
              order.status === "delivered" ? "bg-green shadow-green/20" :
              order.status === "shipping" ? "bg-blue shadow-blue/20" :
              order.status === "processing" ? "bg-orange shadow-orange/20" :
              order.status === "pending" ? "bg-red shadow-red/20" :
              "bg-dark-5"
            }`}>
              {order.status === "delivered" ? "Diterima" :
               order.status === "shipping" ? "Dikirim" :
               order.status === "processing" ? "Diproses" :
               order.status === "pending" ? "Belum Bayar" : order.status}
            </div>
          </div>
          <div className="flex justify-between items-center text-sm border-t border-gray-1 pt-5">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-dark-4 uppercase tracking-widest mb-0.5">Tanggal</span>
              <span className="font-bold text-dark">{formattedDate}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-dark-4 uppercase tracking-widest mb-0.5">Total Bayar</span>
              <span className="font-black text-blue text-lg">{formattedTotal}</span>
            </div>
          </div>
        </div>

        {/* Tracking Number Display Card */}
        {order.tracking_number && (
          <div className="bg-white rounded-[24px] border border-gray-2 p-6 mb-6 shadow-xl shadow-blue/5 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500" />
            <div className="relative z-10 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-blue/10 flex items-center justify-center flex-shrink-0 group-hover:rotate-6 transition-transform">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3C50E0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black text-blue uppercase tracking-[0.2em] mb-1">Nomor Resi {order.courier ? `(${order.courier})` : ""}</p>
                <p className="text-xl font-black text-[#212121] tracking-wider break-all">{order.tracking_number}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={loadingOrderTracking}
                  onClick={() =>
                    handleTrackOrderCourier(
                      orderCourierLabel,
                      order.tracking_number,
                      order.shipping_address?.phone
                    )
                  }
                  className="px-3 py-2 bg-blue text-white rounded-xl text-xs font-bold hover:bg-blue-dark transition-all disabled:opacity-50"
                >
                  {loadingOrderTracking ? "Melacak..." : "Lacak Live"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(order.tracking_number);
                    import("react-hot-toast").then(({ default: toast }) => toast.success("Nomor resi disalin!"));
                  }}
                  className="w-10 h-10 flex items-center justify-center bg-gray-1 text-dark-4 rounded-xl hover:bg-blue hover:text-white transition-all shadow-sm"
                  aria-label="Salin nomor resi"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Realtime Timeline Card */}
        <div className="bg-white rounded-[24px] border border-gray-2 shadow-xl shadow-blue/5 p-6 mb-6">
          <h3 className="text-[14px] font-black uppercase tracking-[0.2em] mb-8 flex items-center gap-2" style={{ color: "#212121" }}>
            Status Pengiriman
          </h3>

          <div className="relative pl-2">
            {statusSteps.map((step, i) => {
              const isActive = i <= currentIdx;
              const isCurrent = i === currentIdx;
              const iconColor = isCurrent ? "#ffffff" : isActive ? "#3C50E0" : "#AAB4C8";
              return (
                <div key={step.key} className="flex gap-6 relative">
                  {/* Vertical Line */}
                  {i < statusSteps.length - 1 && (
                    <div className={`absolute left-[20px] top-[40px] w-[3px] h-[calc(100%-20px)] rounded-full transition-all duration-700 ${i < currentIdx ? "bg-blue shadow-[0_0_10px_rgba(60,80,224,0.3)]" : "bg-gray-2"}`} />
                  )}

                  {/* Dot / Icon Container */}
                  <div className={`relative z-10 w-11 h-11 rounded-[14px] flex items-center justify-center flex-shrink-0 transition-all duration-500 ${
                    isCurrent ? "bg-blue text-white shadow-xl shadow-blue/30 scale-110 -rotate-3" :
                    isActive ? "bg-blue/10 text-blue" :
                    "bg-gray-1 text-dark-5"
                  }`}>
                    {stepIcons[step.key]?.(iconColor)}
                    {isCurrent && (
                      <span className="absolute -top-1 -right-1 flex h-4 w-4">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-blue border-2 border-white"></span>
                      </span>
                    )}
                  </div>

                  {/* Text Content */}
                  <div className={`pb-10 flex-1 transition-opacity duration-500 ${!isActive ? "opacity-40" : "opacity-100"}`}>
                    <div className="flex justify-between items-start">
                      <p className={`font-black text-[15px] uppercase tracking-wide ${isCurrent ? "text-blue" : "text-[#212121]"}`}>
                        {step.label}
                      </p>
                    </div>
                    <p className={`text-[12px] mt-1 leading-relaxed ${isCurrent ? "text-dark-3 font-medium" : "text-dark-5"}`}>
                      {step.desc}
                    </p>
                    {step.time && isActive && (
                      <div className="flex items-center gap-1.5 mt-2">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-dark-5 opacity-50">
                          <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                        </svg>
                        <span className="text-[10px] text-dark-5 font-black uppercase tracking-widest">{step.time}</span>
                      </div>
                    )}

                    {/* Live Courier Tracking Logs from RajaOngkir API */}
                    {step.key === "shipping" && order.tracking_number && (
                      <div className="mt-4 p-4 bg-gray-1 rounded-2xl border border-gray-2 space-y-3 animate-fadeIn">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-blue">
                            {loadingOrderTracking
                              ? "Menghubungkan ke API Kurir..."
                              : orderLiveTracking?.liveAvailable
                              ? `Live Status: ${orderLiveTracking.status || "Tersedia"}`
                              : "Lacak Pengiriman Kurir"}
                          </span>
                          {officialCourierUrl && (
                            <a
                              href={officialCourierUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-bold text-blue hover:underline"
                            >
                              Buka Web Resmi →
                            </a>
                          )}
                        </div>

                        {orderLiveTracking?.liveAvailable &&
                        orderLiveTracking.history.length > 0 ? (
                          <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
                            {orderLiveTracking.history.map((log, idx) => (
                              <div key={idx} className="flex gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-blue mt-1.5 shrink-0" />
                                <div>
                                  <p className="text-[12px] font-bold text-dark leading-snug">
                                    {log.desc}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                    {log.location && (
                                      <span className="text-[10px] text-dark-4 font-medium">
                                        {log.location}
                                      </span>
                                    )}
                                    {log.location && log.date && (
                                      <span className="text-[10px] text-dark-5">•</span>
                                    )}
                                    {log.date && (
                                      <span className="text-[10px] text-dark-5 font-medium italic">
                                        {log.date}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : !loadingOrderTracking && orderLiveTracking?.message ? (
                          <p className="text-[11px] text-dark-4 leading-relaxed">
                            {orderLiveTracking.message}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Products Card */}
        {items.length > 0 && (
          <div className="bg-white rounded-[24px] border border-gray-2 shadow-xl shadow-blue/5 p-6 mb-6">
            <h3 className="text-[14px] font-black uppercase tracking-[0.2em] mb-4" style={{ color: "#212121" }}>
              Produk Dikirim
            </h3>
            <div className="space-y-3">
              {items.map((item: any, idx: number) => {
                const itemTitle = item.title || item.product_name || item.name || "Produk";
                const itemImage =
                  item.image_url ||
                  item.imgs?.thumbnails?.[0] ||
                  item.imgs?.previews?.[0];
                const unitPrice = Number(item.discountedPrice ?? item.price ?? 0);
                return (
                  <div key={idx} className="flex items-center gap-3 p-3 bg-gray-1 rounded-xl">
                    {itemImage && (
                      <img src={itemImage} alt={itemTitle} className="w-12 h-12 rounded-lg object-cover" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold text-dark truncate">{itemTitle}</p>
                      <p className="text-[11px] text-dark-4">
                        {item.quantity} pcs
                        {item.color && ` · ${item.color}`}
                        {item.size && ` · ${item.size}`}
                        {item.sleeve && ` · ${item.sleeve}`}
                      </p>
                    </div>
                    <p className="text-[13px] font-black text-dark whitespace-nowrap">
                      Rp{(unitPrice * (item.quantity || 1)).toLocaleString("id-ID")}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Shipping Address / COD Store Destination (hidden while processing) */}
        {!isProcessing && (isCod || order.shipping_address) && (
          <div className="bg-white rounded-[24px] border border-gray-2 shadow-xl shadow-blue/5 p-6 mb-6">
            <h3 className="text-[14px] font-black uppercase tracking-[0.2em] mb-3" style={{ color: "#212121" }}>
              Alamat Tujuan
            </h3>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-green/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22AD5C" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              {isCod ? (
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-black text-[#212121]">
                    {STORE_PICKUP_LOCATION.name}
                  </p>
                  <p className="text-[13px] text-dark-4 mt-1.5 leading-relaxed font-medium">
                    {STORE_PICKUP_LOCATION.addressLine1}
                    <br />
                    {STORE_PICKUP_LOCATION.addressLine2}
                  </p>
                  <a
                    href={STORE_PICKUP_LOCATION.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-3 px-3.5 py-2 rounded-xl bg-green/10 text-green text-xs font-bold hover:bg-green hover:text-white transition-all"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                    </svg>
                    Buka di Google Maps →
                  </a>
                </div>
              ) : (
                <div>
                  <p className="text-[15px] font-black text-[#212121]">{order.shipping_address.recipientName}</p>
                  <p className="text-[13px] text-dark-4 mt-1.5 leading-relaxed font-medium">
                    {order.shipping_address.streetAddress}
                    {order.shipping_address.kelurahan && `, ${order.shipping_address.kelurahan}`}
                    {order.shipping_address.kecamatan && `, ${order.shipping_address.kecamatan}`}
                    <br />
                    {order.shipping_address.kota && `${order.shipping_address.kota}, `}
                    {order.shipping_address.provinsi} {order.shipping_address.kodePos}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {(order.status === "shipping" ||
          order.status === "shipped" ||
          order.status === "delivered" ||
          Boolean(order.tracking_number)) && (
          <div className="bg-white rounded-[24px] border border-gray-2 shadow-xl shadow-blue/5 p-6 mb-6">
            <h3 className="text-[14px] font-black uppercase tracking-[0.2em] mb-5" style={{ color: "#212121" }}>
              Aksi Cepat
            </h3>
            <div className="space-y-4">
              {/* Konfirmasi Diterima */}
              {(order.status === 'shipping' || order.status === 'shipped') && (
                <button
                  onClick={async () => {
                    const toast = (await import("react-hot-toast")).default;
                    const confirmResult = window.confirm("Apakah pesanan sudah diterima?");
                    if (!confirmResult) return;

                    const { error } = await supabase
                      .from("orders")
                      .update({ status: "delivered" })
                      .eq("id", order.id);

                    if (error) {
                      toast.error("Gagal mengubah status");
                    } else {
                      toast.success("Pesanan dikonfirmasi telah diterima!");
                      setOrder((prev: any) => ({ ...prev, status: "delivered" }));
                      setIsRatingOpen(true);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-3 py-4 bg-blue text-white font-black text-sm rounded-[18px] hover:bg-blue-dark transition-all active:scale-[0.96] shadow-lg shadow-blue/20"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  KONFIRMASI DITERIMA
                </button>
              )}

              {/* Cek Resi */}
              {order.tracking_number && (
                <a
                  href={getCourierTrackingUrl(
                    orderCourierLabel,
                    order.tracking_number
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-3 py-4 bg-blue/5 text-blue font-black text-sm rounded-[18px] hover:bg-blue hover:text-white transition-all border border-blue/10"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  CEK LOKASI PENGIRIMAN
                </a>
              )}

              {/* Kembalikan Barang */}
              {(order.status === "shipping" ||
                order.status === "shipped" ||
                order.status === "delivered") && (
                <>
                  {returnRequest && returnRequest.status !== "rejected" ? (
                    <div className="rounded-[18px] border border-blue/20 bg-blue/5 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-blue">
                          Pengajuan Pengembalian Barang
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            returnRequest.status === "approved"
                              ? "bg-green/15 text-green"
                              : returnRequest.status === "completed"
                              ? "bg-blue text-white"
                              : "bg-orange/15 text-orange"
                          }`}
                        >
                          {returnRequest.status === "approved"
                            ? "Disetujui"
                            : returnRequest.status === "completed"
                            ? "Selesai"
                            : "Menunggu Tinjauan"}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-dark">
                        Alasan: {returnRequest.reason}
                      </p>
                      {returnRequest.detail && (
                        <p className="text-xs text-dark-4">{returnRequest.detail}</p>
                      )}
                      {returnRequest.admin_note && (
                        <p className="text-xs font-medium text-blue bg-white/80 rounded-lg p-2 border border-blue/10">
                          Catatan Admin: {returnRequest.admin_note}
                        </p>
                      )}
                      {returnRequest.proof_url && (
                        <a
                          href={normalizeImageSrc(returnRequest.proof_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue hover:underline"
                        >
                          Lihat Foto Bukti Kamera →
                        </a>
                      )}

                      {(returnRequest.return_tracking_number ||
                        returnRequest.return_receipt_url) && (
                        <div className="rounded-xl bg-white border border-blue/15 p-3.5 space-y-2 mt-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-black uppercase tracking-wider text-dark">
                              Resi Pengiriman Pengembalian
                            </span>
                            {returnRequest.status === "approved" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnCourier(
                                      returnRequest.return_courier || ""
                                    );
                                    setReturnTrackingNumber(
                                      returnRequest.return_tracking_number || ""
                                    );
                                    setReturnReceiptFile(null);
                                    setIsReturnShippingModalOpen(true);
                                  }}
                                  className="text-[11px] font-bold text-blue hover:underline"
                                >
                                  Ubah Resi
                                </button>
                              )}
                          </div>
                          {returnRequest.return_courier && (
                            <p className="text-xs text-dark-4">
                              Kurir:{" "}
                              <span className="font-bold text-dark">
                                {returnRequest.return_courier}
                              </span>
                            </p>
                          )}
                          {returnRequest.return_tracking_number && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-black text-blue tracking-wide">
                                {returnRequest.return_tracking_number}
                              </p>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(
                                      returnRequest.return_tracking_number
                                    );
                                    import("react-hot-toast").then(
                                      ({ default: toast }) =>
                                        toast.success("Nomor resi disalin!")
                                    );
                                  }}
                                  className="px-2.5 py-1 rounded-md bg-gray-1 text-[11px] font-bold text-dark hover:bg-blue hover:text-white transition-colors"
                                >
                                  Salin
                                </button>
                                <button
                                  type="button"
                                  disabled={loadingReturnTracking}
                                  onClick={() =>
                                    handleTrackReturnCourier(
                                      returnRequest.return_courier,
                                      returnRequest.return_tracking_number
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-md bg-blue text-[11px] font-bold text-white hover:bg-blue-dark transition-colors disabled:opacity-50"
                                >
                                  {loadingReturnTracking
                                    ? "Melacak..."
                                    : "Lacak"}
                                </button>
                                <a
                                  href={getCourierTrackingUrl(
                                    returnRequest.return_courier,
                                    returnRequest.return_tracking_number
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-md bg-blue/10 text-[11px] font-bold text-blue hover:bg-blue hover:text-white transition-colors"
                                >
                                  Cek {returnRequest.return_courier || "Resi"} →
                                </a>
                              </div>
                            </div>
                          )}
                          {returnLiveTracking && (
                            <div className="rounded-lg bg-gray-1 border border-gray-2 p-2.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-dark">
                                  {returnLiveTracking.liveAvailable
                                    ? `Status Kurir: ${returnLiveTracking.status || "Tersedia"}`
                                    : "Tautan Lacak Kurir"}
                                </span>
                                <a
                                  href={returnLiveTracking.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] font-bold text-blue hover:underline"
                                >
                                  Buka Web Resmi →
                                </a>
                              </div>
                              {returnLiveTracking.history.length > 0 ? (
                                <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                                  {returnLiveTracking.history.map((h, i) => (
                                    <div
                                      key={i}
                                      className="text-[11px] border-l-2 border-blue/40 pl-2"
                                    >
                                      <p className="font-semibold text-dark">
                                        {h.desc}
                                      </p>
                                      <p className="text-[10px] text-dark-4">
                                        {h.date}
                                        {h.location ? ` · ${h.location}` : ""}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                returnLiveTracking.message && (
                                  <p className="text-[11px] text-dark-4 leading-snug">
                                    {returnLiveTracking.message}
                                  </p>
                                )
                              )}
                            </div>
                          )}
                          {returnRequest.return_receipt_url && (
                            <div className="pt-1.5 space-y-2">
                              <a
                                href={normalizeImageSrc(returnRequest.return_receipt_url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block overflow-hidden rounded-lg border border-gray-2 bg-gray-1"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={normalizeImageSrc(returnRequest.return_receipt_url)}
                                  alt="Foto Bukti Resi Pengembalian"
                                  className="w-full max-h-[180px] object-contain mx-auto"
                                />
                              </a>
                              <a
                                href={normalizeImageSrc(returnRequest.return_receipt_url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue hover:underline"
                              >
                                Lihat Foto Bukti Resi →
                              </a>
                            </div>
                          )}
                        </div>
                      )}

                      {returnRequest.status === "approved" &&
                        !returnRequest.return_tracking_number &&
                        !returnRequest.return_receipt_url && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnCourier(
                                returnRequest.return_courier || ""
                              );
                              setReturnTrackingNumber(
                                returnRequest.return_tracking_number || ""
                              );
                              setReturnReceiptFile(null);
                              setIsReturnShippingModalOpen(true);
                            }}
                            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue text-white text-xs font-black hover:bg-blue-dark transition-all shadow-lg shadow-blue/20 mt-1"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="17 8 12 3 7 8" />
                              <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            Upload Nomor Resi Pengembalian
                          </button>
                        )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {returnRequest?.status === "rejected" && (
                        <div className="rounded-xl border border-red/20 bg-red/5 p-3 text-xs text-red">
                          <span className="font-bold">Pengajuan sebelumnya ditolak.</span>
                          {returnRequest.admin_note && ` Alasan: ${returnRequest.admin_note}`}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReturnPhotoBlob(null);
                          setIsReturnModalOpen(true);
                        }}
                        className="w-full flex items-center justify-center gap-3 py-4 bg-blue/5 text-blue font-black text-sm rounded-[18px] hover:bg-blue hover:text-white transition-all border border-blue/20"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="1 4 1 10 7 10" />
                          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                        </svg>
                        KEMBALIKAN BARANG
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Separate Card: Hubungi Penjual (WA) */}
        <div className="bg-white rounded-[24px] border border-gray-2 shadow-xl shadow-blue/5 p-6 mb-6">
          <a
            href={`https://wa.me/6287794945670?text=${encodeURIComponent(`Halo, saya ingin menanyakan status pesanan #${order.id.slice(-8).toUpperCase()}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-3 py-4 bg-blue/5 text-blue font-black text-sm rounded-[18px] hover:bg-blue hover:text-white transition-all border border-blue/10"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            HUBUNGI PENJUAL (WA)
          </a>
        </div>

        {/* Global Back Link */}
        <Link
          href="/transactions"
          className="flex items-center justify-center gap-2 py-4 text-blue font-black text-sm hover:underline transition-all"
        >
          ← Kembali ke Daftar Transaksi
        </Link>
      </div>

      {/* Return / Complaint Modal */}
      {isReturnModalOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-dark/60 backdrop-blur-sm p-3 sm:p-4 overscroll-contain">
          <div className="bg-white rounded-[24px] w-full max-w-[480px] max-h-[90dvh] overflow-hidden shadow-2xl flex flex-col">
            <form onSubmit={handleReturnSubmit} className="flex flex-col max-h-[90dvh]">
              <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6 border-b border-gray-2 shrink-0 bg-white">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-dark">
                    Kembalikan Barang
                  </h3>
                  <p className="text-xs text-dark-4 mt-0.5">
                    Pesanan #{order.id.slice(-8).toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsReturnModalOpen(false);
                    setReturnPhotoBlob(null);
                  }}
                  aria-label="Tutup modal"
                  className="w-8 h-8 rounded-full bg-gray-1 text-dark-4 hover:text-dark flex items-center justify-center font-bold shrink-0"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 space-y-5">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-dark-4 mb-2">
                    Alasan Pengembalian
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2.5">
                    {[
                      "Barang tidak sesuai",
                      "Ukuran / warna salah",
                      "Barang rusak / cacat",
                      "Jumlah kurang",
                    ].map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setReturnReason(option)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                          returnReason === option
                            ? "bg-blue text-white border-blue"
                            : "bg-gray-1 text-dark-4 border-gray-2 hover:border-blue/40"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="Tulis alasan pengembalian..."
                    className="w-full rounded-xl bg-gray-1 border border-gray-2 px-3.5 py-2.5 text-sm outline-none focus:border-blue"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-dark-4 mb-2">
                    Keterangan Tambahan
                  </label>
                  <textarea
                    value={returnDetail}
                    onChange={(e) => setReturnDetail(e.target.value)}
                    placeholder="Jelaskan ketidaksesuaian barang (contoh: ukuran yang dikirim tidak sesuai pesanan)..."
                    rows={3}
                    className="w-full rounded-xl bg-gray-1 border border-gray-2 p-3 text-sm outline-none focus:border-blue resize-none"
                  />
                </div>

                <div className="space-y-2.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-dark-4">
                    Wajib Foto Bukti Langsung (Kamera)
                  </label>
                  <div className="rounded-xl bg-red/5 border border-red/20 p-3 text-xs text-red font-semibold">
                    Wajib ambil foto bukti barang langsung menggunakan kamera (tidak diperbolehkan upload file dari galeri).
                  </div>
                  <CameraProofCapture
                    onCapture={setReturnPhotoBlob}
                    idleButtonText="Ambil Foto Bukti Barang"
                    previewAlt="Preview Foto Bukti Pengembalian"
                    permissionErrorText="Izin kamera ditolak. Aktifkan izin kamera di browser untuk mengambil foto bukti pengembalian barang."
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 px-5 py-4 sm:px-6 border-t border-gray-2 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setIsReturnModalOpen(false);
                    setReturnPhotoBlob(null);
                  }}
                  disabled={isSubmittingReturn}
                  className="px-5 py-3 rounded-xl bg-gray-1 text-dark-4 font-bold text-sm hover:bg-gray-2 transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReturn || !returnPhotoBlob}
                  className="flex-1 py-3 px-5 rounded-xl bg-blue text-white font-black text-sm hover:bg-blue-dark transition-all shadow-lg shadow-blue/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmittingReturn
                    ? "Mengirim Komplain..."
                    : "Kirim Pengajuan Pengembalian"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Shipping Receipt Modal */}
      {isReturnShippingModalOpen && returnRequest?.status === "approved" && (
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-dark/60 backdrop-blur-sm p-3 sm:p-4 overscroll-contain"
          onClick={() => {
            if (!isSubmittingReturnShipping) {
              setIsReturnShippingModalOpen(false);
              setReturnReceiptFile(null);
            }
          }}
        >
          <div
            className="bg-white rounded-[24px] w-full max-w-[480px] max-h-[90dvh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <form
              onSubmit={handleReturnShippingSubmit}
              className="flex flex-col max-h-[90dvh]"
            >
              <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6 border-b border-gray-2 shrink-0 bg-white">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-dark">
                    {returnRequest.return_tracking_number ||
                    returnRequest.return_receipt_url
                      ? "Perbarui Resi Pengembalian"
                      : "Upload Nomor Resi Pengembalian"}
                  </h3>
                  <p className="text-xs text-dark-4 mt-0.5">
                    Pesanan #{order.id.slice(-8).toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsReturnShippingModalOpen(false);
                    setReturnReceiptFile(null);
                  }}
                  disabled={isSubmittingReturnShipping}
                  aria-label="Tutup modal"
                  className="w-8 h-8 rounded-full bg-gray-1 text-dark-4 hover:text-dark flex items-center justify-center font-bold shrink-0 disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 space-y-5">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-dark-4 mb-2">
                    Kurir Pengiriman (Opsional)
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2.5">
                    {COURIER_OPTIONS.map((kurir) => (
                      <button
                        key={kurir}
                        type="button"
                        onClick={() => setReturnCourier(kurir)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                          returnCourier === kurir
                            ? "bg-blue text-white border-blue"
                            : "bg-gray-1 text-dark-4 border-gray-2 hover:border-blue/40"
                        }`}
                      >
                        {kurir}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={returnCourier}
                    onChange={(e) => setReturnCourier(e.target.value)}
                    placeholder="Nama kurir (contoh: JNE / J&T / SPX Express)"
                    className="w-full rounded-xl bg-gray-1 border border-gray-2 px-3.5 py-2.5 text-sm outline-none focus:border-blue"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-dark-4 mb-2">
                    Nomor Resi Pengembalian
                  </label>
                  <input
                    type="text"
                    value={returnTrackingNumber}
                    onChange={(e) => setReturnTrackingNumber(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Masukkan nomor resi pengiriman..."
                    className="w-full rounded-xl bg-gray-1 border border-gray-2 px-3.5 py-2.5 text-sm font-semibold text-dark outline-none focus:border-blue"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-dark-4">
                    Foto Bukti Resi
                  </label>
                  <CameraProofCapture
                    compact
                    variant="upload"
                    onCapture={setReturnReceiptFile}
                    idleButtonText="Foto Resi Pakai Kamera"
                    helperText="Ketuk untuk membuka kamera dan memotret struk resi"
                    previewAlt="Preview Foto Kamera Resi"
                    permissionErrorText="Izin kamera ditolak. Aktifkan izin kamera di browser untuk mengambil foto bukti resi pengiriman."
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 px-5 py-4 sm:px-6 border-t border-gray-2 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setIsReturnShippingModalOpen(false);
                    setReturnReceiptFile(null);
                  }}
                  disabled={isSubmittingReturnShipping}
                  className="px-5 py-3 rounded-xl bg-gray-1 text-dark-4 font-bold text-sm hover:bg-gray-2 transition-all disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReturnShipping}
                  className="flex-1 py-3 px-5 rounded-xl bg-blue text-white font-black text-sm hover:bg-blue-dark transition-all shadow-lg shadow-blue/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmittingReturnShipping
                    ? "Mengirim Resi..."
                    : returnRequest.return_tracking_number ||
                      returnRequest.return_receipt_url
                    ? "Simpan Perubahan Resi"
                    : "Kirim Nomor Resi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rating Satisfaction Modal */}
      {isRatingOpen && (
        <div className="fixed inset-0 z-[100000] overflow-y-auto overscroll-contain bg-dark/60 backdrop-blur-sm animate-fadeIn">
          <div className="flex min-h-full items-center justify-center px-4 py-6">
            <div className="bg-white rounded-[24px] sm:rounded-[32px] w-full max-w-[420px] overflow-hidden shadow-2xl animate-scaleUp my-auto">
            <div className="relative pt-8 sm:pt-12 pb-6 sm:pb-8 px-6 sm:px-8 text-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-green/10 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                <svg width="32" height="32" className="sm:w-10 sm:h-10" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="3">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              
              <h3 className="text-xl sm:text-2xl font-black text-dark mb-1.5 sm:mb-2">Pesanan Selesai!</h3>
              <p className="text-dark-4 text-[13px] sm:text-sm mb-6 sm:mb-8">Bagaimana pengalaman Anda berbelanja di Seragam Sekolah?</p>

              {/* Star Rating */}
              <div className="flex justify-center gap-2 sm:gap-3 mb-6 sm:mb-8">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    onClick={() => setRating(s)}
                    className={`transition-all duration-300 transform ${s <= rating ? "text-orange scale-110" : "text-gray-2"}`}
                  >
                    <svg width="30" height="30" className="sm:w-9 sm:h-9" viewBox="0 0 24 24" fill={s <= rating ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </button>
                ))}
              </div>

              {/* Comment Field */}
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tulis kesan Anda (opsional)..."
                className="w-full rounded-xl sm:rounded-2xl bg-gray-1 border border-gray-2 p-3 sm:p-4 text-sm outline-none focus:border-blue transition-all mb-6 sm:mb-8 resize-none"
                rows={3}
              ></textarea>

              <div className="flex flex-col gap-2 sm:gap-3">
                <button
                  onClick={handleRatingSubmit}
                  disabled={isSubmittingRating}
                  className="w-full py-3.5 sm:py-4 bg-blue text-white font-black text-sm rounded-[14px] sm:rounded-[18px] hover:bg-blue-dark transition-all active:scale-[0.96] shadow-lg shadow-blue/20 flex items-center justify-center gap-2"
                >
                  {isSubmittingRating ? "Mengirim..." : "Kirim Penilaian"}
                </button>
                <button
                  onClick={() => setIsRatingOpen(false)}
                  className="w-full py-2 sm:py-4 text-dark-5 font-bold text-sm hover:text-dark transition-all"
                >
                  Nanti Saja
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

const TrackingPage = () => {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center h-screen bg-white">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue"></div>
        </div>
      }
    >
      <Suspense fallback={null}>
        <TrackingContent />
      </Suspense>
    </Suspense>
  );
};

export default TrackingPage;
