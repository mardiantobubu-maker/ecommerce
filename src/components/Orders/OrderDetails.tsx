import React from "react";
import Link from "next/link";
import CameraProofCapture from "./CameraProofCapture";
import BankTransferInfo from "../Common/BankTransferInfo";
import StorePickupAddress from "../Common/StorePickupAddress";
import { formatKodiSummary, formatRupiah } from "@/utils/kodiPricing";
import { isCodOrder } from "@/lib/store-location";
import { normalizeImageSrc } from "@/lib/image-url";
import {
  DP_FORFEITED_NOTICE,
  getBookingDpState,
  stripSettlementMarker,
} from "@/lib/booking-dp";

const STATUS_META_MAP: Record<
  string,
  { label: string; badgeClass: string; dotClass: string }
> = {
  delivered: {
    label: "Selesai",
    badgeClass: "text-green bg-green/10",
    dotClass: "bg-green",
  },
  completed: {
    label: "Selesai",
    badgeClass: "text-green bg-green/10",
    dotClass: "bg-green",
  },
  processing: {
    label: "Diproses",
    badgeClass: "text-yellow bg-yellow/10",
    dotClass: "bg-yellow",
  },
  shipped: {
    label: "Dikirim",
    badgeClass: "text-yellow bg-yellow/10",
    dotClass: "bg-yellow",
  },
  shipping: {
    label: "Dikirim",
    badgeClass: "text-yellow bg-yellow/10",
    dotClass: "bg-yellow",
  },
  pending: {
    label: "Belum Bayar",
    badgeClass: "text-red bg-red/10",
    dotClass: "bg-red",
  },
  "on-hold": {
    label: "Ditahan",
    badgeClass: "text-red bg-red/10",
    dotClass: "bg-red",
  },
  return: {
    label: "Pengembalian",
    badgeClass: "text-orange bg-orange/10",
    dotClass: "bg-orange",
  },
  returned: {
    label: "Pengembalian",
    badgeClass: "text-orange bg-orange/10",
    dotClass: "bg-orange",
  },
  canceled: {
    label: "Dibatalkan",
    badgeClass: "text-dark-4 bg-gray-2",
    dotClass: "bg-dark-4",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "text-dark-4 bg-gray-2",
    dotClass: "bg-dark-4",
  },
};

function getOrderStatusMeta(status?: string) {
  const normalized = String(status || "pending").toLowerCase();
  return (
    STATUS_META_MAP[normalized] || {
      label: status || "Tidak Diketahui",
      badgeClass: "text-dark-4 bg-gray-2",
      dotClass: "bg-dark-4",
    }
  );
}

function getPaymentMethodLabel(method?: string) {
  const normalized = String(method || "").toLowerCase();
  if (normalized === "cash") return "Bayar di Tempat (COD)";
  if (normalized === "invoice") return "Invoice / Penagihan (B2B)";
  if (normalized === "bank") return "Transfer Bank";
  return method || "Transfer Bank";
}

function getShippingMethodLabel(shippingMethod?: string, courier?: string) {
  const normalized = String(shippingMethod || "").toLowerCase();
  if (normalized === "free") return "Ambil Sendiri di Lokasi";
  if (normalized === "dp_pending") return "Ditentukan saat pelunasan";
  if (courier) return courier;
  if (shippingMethod) return String(shippingMethod).toUpperCase();
  return "Pengiriman Reguler";
}

function formatTransactionDate(orderItem: any) {
  if (orderItem?.created_at) {
    const parsed = new Date(orderItem.created_at);
    if (!Number.isNaN(parsed.getTime())) {
      const dateStr = parsed.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      const timeStr = parsed.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });
      return `${dateStr} · ${timeStr}`;
    }
  }
  return orderItem?.createdAt || "-";
}

function formatAddressLines(addr: any) {
  if (!addr) return null;
  const line1Parts = [
    addr.streetAddress,
    addr.kelurahan,
    addr.kecamatan,
  ].filter(Boolean);
  const line2Parts = [addr.kota, addr.provinsi].filter(Boolean);
  const fullLine2 = [line2Parts.join(", "), addr.kodePos]
    .filter(Boolean)
    .join(" ");

  return {
    recipientName: addr.recipientName || "",
    phone: addr.phone || "",
    detail: [line1Parts.join(", "), fullLine2].filter(Boolean).join(", "),
  };
}

const BookingDpSummary = ({ orderItem }: { orderItem: any }) => {
  if (!orderItem?.is_booking || !orderItem?.dp_amount) return null;
  const dpState = getBookingDpState(orderItem);
  const {
    isPartialDp,
    dpAmount,
    remainingAmount,
    isDpPaid: isDpSubmitted,
    dueDateLong,
    daysLeft,
    isNearDue,
    isForfeited,
  } = dpState;
  const normalizedStatus = String(orderItem?.status || "pending").toLowerCase();
  const dpStatusText = isForfeited
    ? "DP Hangus"
    : !isPartialDp
    ? isDpSubmitted
      ? "Lunas"
      : "Menunggu Bukti"
    : !isDpSubmitted
    ? "Menunggu Bukti DP"
    : normalizedStatus === "pending" || normalizedStatus === "on-hold"
    ? "Sudah DP (Verifikasi)"
    : "Sudah DP";

  return (
    <div
      className={`p-4 rounded-xl border mt-3 ${
        isForfeited
          ? "bg-red/5 border-red/20"
          : "bg-blue/5 border-blue/20"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p
          className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${
            isForfeited ? "text-red" : "text-blue"
          }`}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
          Rincian Pembayaran DP
        </p>
        <span
          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
            isForfeited
              ? "bg-red/10 text-red border-red/20"
              : isDpSubmitted
              ? "bg-green/10 text-green border-green/20"
              : "bg-orange/10 text-orange border-orange/20"
          }`}
        >
          {isForfeited ? "⚠ " : isDpSubmitted ? "✓ " : ""}
          {dpStatusText}
        </span>
      </div>
      {orderItem?.booking_period && (
        <p className="text-xs text-dark-4 mb-1">
          Jadwal Pengiriman:{" "}
          <span className="font-semibold text-dark">
            {orderItem.booking_period}
          </span>
        </p>
      )}
      {isPartialDp && dueDateLong && (
        <p
          className={`text-xs mb-2 ${
            isForfeited
              ? "text-red font-semibold"
              : isNearDue
              ? "text-orange font-semibold"
              : "text-dark-4"
          }`}
        >
          Jatuh Tempo Pelunasan:{" "}
          <span className="font-bold">
            {dueDateLong}
            {!isForfeited && daysLeft !== null && daysLeft >= 0
              ? ` (sisa ${daysLeft} hari)`
              : ""}
          </span>
        </p>
      )}
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm text-dark-4">
          {isPartialDp && isDpSubmitted ? "DP Dibayar" : "Nilai DP"} (
          {orderItem.dp_option === "dp30"
            ? "30%"
            : orderItem.dp_option === "dp50"
            ? "50%"
            : "Lunas"}
          ):
        </span>
        <span
          className={`text-sm font-bold ${
            isForfeited ? "text-red line-through" : "text-blue"
          }`}
        >
          {formatRupiah(dpAmount)}
        </span>
      </div>
      {isPartialDp && (
        <div className="flex justify-between items-center pt-2 border-t border-blue/10">
          <span className="text-sm text-dark-4">Sisa Pelunasan:</span>
          <span className="text-sm font-bold text-dark">
            {formatRupiah(remainingAmount)}
          </span>
        </div>
      )}
      <p
        className={`text-[11px] italic mt-2.5 leading-relaxed ${
          isForfeited ? "text-red font-medium" : "text-dark-5"
        }`}
      >
        {isForfeited
          ? `* ${DP_FORFEITED_NOTICE}`
          : dueDateLong
          ? `* Mohon lunasi sisa pembayaran paling lambat ${dueDateLong}. Melewati tanggal jatuh tempo tanpa pelunasan atau konfirmasi, pesanan dianggap batal otomatis dan DP dinyatakan hangus (tidak dapat dikembalikan).`
          : "* Pelunasan wajib dilakukan sebelum tanggal jatuh tempo pengiriman. Melewati batas waktu tersebut, pesanan batal otomatis dan DP dinyatakan hangus."}
      </p>
    </div>
  );
};

const PAYMENT_SUMMARY_GRID_CLASS =
  "hidden md:grid md:grid-cols-[95px_115px_1fr_105px] md:gap-3 md:items-center";

const OrderDetails = ({ orderItem, toggleModal }: any) => {
  const status = String(orderItem?.status || "pending").toLowerCase();
  const isPaymentProofMode = status === "pending" || status === "on-hold";
  const isCod = isCodOrder(orderItem?.payment_method);
  const statusMeta = getOrderStatusMeta(status);
  const orderId = String(orderItem?.orderId || orderItem?.id || "");
  const shortOrderId = orderId ? orderId.slice(-8).toUpperCase() : "...";
  const formattedDate = formatTransactionDate(orderItem);
  const items: any[] = Array.isArray(orderItem?.items)
    ? orderItem.items
    : Array.isArray(orderItem?.order_items)
    ? orderItem.order_items
    : [];

  const shippingCost = Number(orderItem?.shipping_cost || 0);
  const totalAmount = Number(orderItem?.total_amount || 0);
  const itemsSubtotal =
    items.length > 0
      ? items.reduce((sum, item) => {
          const unitPrice = Number(item?.discountedPrice ?? item?.price ?? 0);
          const qty = Number(item?.quantity || 1);
          return sum + unitPrice * qty;
        }, 0)
      : Math.max(0, totalAmount - shippingCost);
  const formattedTotal = orderItem?.total || formatRupiah(totalAmount);
  const address = formatAddressLines(orderItem?.shipping_address);

  const handleUploadProof = async (file: Blob) => {
    const { supabase } = await import("@/lib/supabase");
    const toast = (await import("react-hot-toast")).default;

    const loadingToast = toast.loading("Sedang mengunggah bukti...");

    try {
      const contentType = file.type || "image/webp";
      const fileExt = contentType === "image/png" ? "png" : contentType === "image/jpeg" ? "jpg" : "webp";
      const fileName = `payment-proofs/${orderId}-${Date.now()}.${fileExt}`;
      const { data, error } = await supabase.storage
        .from("payment-proofs")
        .upload(fileName, file, { contentType });

      if (error) throw error;

      const {
        data: { publicUrl },
      } = supabase.storage.from("payment-proofs").getPublicUrl(data.path);

      const { error: updateError } = await supabase
        .from("orders")
        .update({ payment_proof: publicUrl })
        .eq("id", orderId);

      if (updateError) throw updateError;

      try {
        if (orderItem?.user_id) {
          sessionStorage.removeItem(`orders_list_cache_v1_${orderItem.user_id}`);
        }
      } catch {
        // Ignore storage errors
      }

      toast.dismiss(loadingToast);

      const url = new URL(window.location.href);
      url.searchParams.delete("id");
      window.history.replaceState({}, "", url.pathname + url.search);

      if (toggleModal) toggleModal(false);
    } catch (err: any) {
      toast.dismiss(loadingToast);
      toast.error("Gagal mengunggah: " + err.message);
      throw err;
    }
  };

  if (!isPaymentProofMode) {
    return (
      <div className="space-y-5">
        {/* Ringkasan Transaksi */}
        <div className="rounded-xl border border-gray-2 bg-gray-1/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-dark-4">
                ID Transaksi
              </p>
              <p className="text-base font-black text-blue mt-0.5">
                #{shortOrderId}
              </p>
              <p className="text-xs text-dark-4 mt-1">{formattedDate}</p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold py-1 px-3 rounded-full uppercase tracking-wider ${statusMeta.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
          </div>

          {(status === "canceled" || status === "cancelled") &&
            orderItem?.cancellation_note && (
              <div className="mt-3 rounded-lg border border-red/15 bg-red/5 px-3 py-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-red">
                  Alasan Pembatalan
                </p>
                <p className="text-xs font-medium text-dark mt-0.5">
                  {orderItem.cancellation_note}
                </p>
              </div>
            )}
        </div>

        {/* Produk Dipesan */}
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-dark-4 mb-2.5">
            Produk Dipesan ({items.length > 0 ? `${items.length} item` : "1 item"})
          </p>
          {items.length > 0 ? (
            <div className="space-y-2.5">
              {items.map((item: any, idx: number) => {
                const itemName =
                  item.title || item.product_name || item.name || "Produk";
                const itemImg =
                  item.image_url ||
                  item.imgs?.thumbnails?.[0] ||
                  item.imgs?.previews?.[0];
                const unitPrice = Number(
                  item.discountedPrice ?? item.price ?? 0
                );
                const itemQty = Number(item.quantity || 1);
                const breakdown = item.variantBreakdown || item.variant_details;
                const hasBreakdown =
                  breakdown &&
                  typeof breakdown === "object" &&
                  Object.values(breakdown).some((v: any) => Number(v) > 0);
                const variantTags = [
                  item.color,
                  item.size,
                  item.sleeve,
                  item.fit,
                ].filter(Boolean);

                return (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-3 rounded-xl border border-gray-2 bg-white"
                  >
                    {itemImg && (
                      <img
                        src={itemImg}
                        alt={itemName}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-gray-2"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-dark leading-snug">
                        {itemName}
                      </p>
                      <p className="text-xs text-dark-4 mt-0.5">
                        {itemQty} pcs × {formatRupiah(unitPrice)}
                        {variantTags.length > 0 &&
                          ` · ${variantTags.join(" · ")}`}
                      </p>
                      {hasBreakdown && (
                        <p className="text-[11px] text-dark-4 mt-1 bg-gray-1 px-2 py-1 rounded-md inline-block">
                          {formatKodiSummary(breakdown)}
                        </p>
                      )}
                    </div>
                    <p className="text-sm font-bold text-dark whitespace-nowrap">
                      {formatRupiah(unitPrice * itemQty)}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-3 rounded-xl border border-gray-2 bg-white text-sm font-medium text-dark">
              {orderItem?.title || "Pesanan Produk"}
            </div>
          )}
        </div>

        {/* Informasi Pengiriman */}
        <div className="rounded-xl border border-gray-2 p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-dark-4">
            Informasi Pengiriman
          </p>

          <div className="flex justify-between items-center gap-3 text-sm">
            <span className="text-dark-4">Metode Pengiriman</span>
            <span className="font-semibold text-dark text-right">
              {getShippingMethodLabel(
                orderItem?.shipping_method,
                orderItem?.courier
              )}
            </span>
          </div>

          {orderItem?.tracking_number && (
            <div className="flex flex-wrap justify-between items-center gap-2 text-sm pt-2 border-t border-gray-2">
              <span className="text-dark-4">Nomor Resi</span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-blue">
                  {orderItem.tracking_number}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    navigator.clipboard.writeText(orderItem.tracking_number);
                    const toast = (await import("react-hot-toast")).default;
                    toast.success("Nomor resi disalin!");
                  }}
                  className="text-xs font-bold px-2 py-1 rounded-md bg-gray-1 text-dark hover:bg-blue hover:text-white transition-colors"
                >
                  Salin
                </button>
                <Link
                  href={`/tracking?id=${orderId}`}
                  onClick={() => toggleModal?.(false)}
                  className="text-xs font-bold px-2 py-1 rounded-md bg-blue/10 text-blue hover:bg-blue hover:text-white transition-colors"
                >
                  Lacak
                </Link>
              </div>
            </div>
          )}

          {!(isCod && status === "processing") && (
            <div className="pt-2 border-t border-gray-2">
              {isCod ? (
                <StorePickupAddress compact />
              ) : (
                <>
                  <p className="text-xs font-semibold text-dark-4 mb-1">
                    Alamat Penerima
                  </p>
                  {address ? (
                    <div className="text-sm text-dark leading-relaxed">
                      <p className="font-bold">
                        {address.recipientName}
                        {address.phone ? ` (${address.phone})` : ""}
                      </p>
                      <p className="text-dark-3 text-xs mt-0.5">{address.detail}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-dark-4">
                      Detail alamat tidak tersedia
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {stripSettlementMarker(orderItem?.notes) && (
            <div className="pt-2 border-t border-gray-2">
              <p className="text-xs font-semibold text-dark-4 mb-1">
                Catatan Pesanan
              </p>
              <p className="text-xs text-dark-3 italic">
                {stripSettlementMarker(orderItem.notes)}
              </p>
            </div>
          )}
        </div>

        {/* Rincian Pembayaran */}
        <div className="rounded-xl border border-gray-2 p-4 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-dark-4 mb-1">
            Rincian Pembayaran
          </p>

          <div className="flex justify-between items-center text-sm">
            <span className="text-dark-4">Metode Pembayaran</span>
            <span className="font-semibold text-dark">
              {getPaymentMethodLabel(orderItem?.payment_method)}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-dark-4">Subtotal Produk</span>
            <span className="font-semibold text-dark">
              {formatRupiah(itemsSubtotal)}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-dark-4">Ongkos Kirim</span>
            <span className="font-semibold text-dark">
              {String(orderItem?.shipping_method || "").toLowerCase() === "dp_pending"
                ? "Ditentukan saat pelunasan"
                : shippingCost > 0
                ? formatRupiah(shippingCost)
                : "Gratis"}
            </span>
          </div>

          <div className="flex justify-between items-center pt-2.5 border-t border-gray-2">
            <span className="text-sm font-bold text-dark">Total Transaksi</span>
            <span className="text-base font-black text-blue">
              {formattedTotal}
            </span>
          </div>

          <BookingDpSummary orderItem={orderItem} />
        </div>

        {/* Bukti Pembayaran (Read-only) */}
        {orderItem?.payment_proof && (
          <div className="rounded-xl border border-gray-2 bg-gray-1/60 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold uppercase tracking-wider text-dark-4">
                {orderItem?.payment_method === "invoice"
                  ? "Dokumen MOU / Invoice"
                  : "Bukti Pembayaran"}
              </p>
              <a
                href={normalizeImageSrc(orderItem.payment_proof)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-blue hover:underline"
              >
                Lihat Penuh
              </a>
            </div>
            <div className="overflow-hidden rounded-lg border border-gray-2 bg-white">
              <img
                src={normalizeImageSrc(orderItem.payment_proof)}
                alt="Bukti Pembayaran"
                className="w-full h-auto max-h-[260px] object-contain mx-auto"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Mobile summary strip */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-3 md:hidden">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-blue">#{shortOrderId}</span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold py-0.5 px-2 rounded-full uppercase ${statusMeta.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>
        </div>
        <span className="text-sm font-bold text-dark">{formattedTotal}</span>
      </div>

      <div className={`${PAYMENT_SUMMARY_GRID_CLASS} py-3 px-2`}>
        <p className="text-custom-sm text-dark">Pesanan</p>
        <p className="text-custom-sm text-dark">Tanggal</p>
        <p className="text-custom-sm text-dark">Status</p>
        <p className="text-custom-sm text-dark text-right">Total</p>
      </div>

      <div className={`${PAYMENT_SUMMARY_GRID_CLASS} border-t border-gray-3 py-4 px-2`}>
        <p className="text-custom-sm font-semibold text-blue whitespace-nowrap">
          #{shortOrderId}
        </p>
        <p className="text-custom-sm text-dark whitespace-nowrap">
          {orderItem.createdAt}
        </p>
        <div>
          <p
            className={`inline-flex items-center gap-1.5 text-custom-sm font-bold py-0.5 px-2.5 rounded-[30px] whitespace-nowrap ${statusMeta.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </p>
        </div>
        <p className="text-custom-sm font-bold text-dark text-right whitespace-nowrap">
          {formattedTotal}
        </p>
      </div>

      <div className="w-full md:mt-2 md:border-t md:border-gray-3 md:pt-4">
        {isCod ? (
          <div className="mb-4">
            <StorePickupAddress compact />
          </div>
        ) : (
          <>
            <p className="font-bold text-dark mb-2">Alamat Pengiriman:</p>
            <p className="text-sm text-dark-3 mb-4">
              {address
                ? `${address.recipientName ? `${address.recipientName}, ` : ""}${address.detail}`
                : "Detail alamat tidak tersedia"}
            </p>
          </>
        )}

        <BookingDpSummary orderItem={orderItem} />
      </div>

      {orderItem.payment_method !== "cash" &&
        orderItem.payment_method !== "invoice" && (
          <div className="w-full mt-5 bg-gray-2/50 p-4 sm:p-5 rounded-xl">
            <p className="font-bold text-dark mb-3 flex items-center gap-2">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              Bukti Pembayaran:
            </p>

            {orderItem.payment_proof ? (
              <div className="relative group overflow-hidden rounded-xl border border-gray-2 shadow-sm bg-gray-1">
                <img
                  src={normalizeImageSrc(orderItem.payment_proof)}
                  alt="Bukti Pembayaran"
                  className="w-full h-auto max-h-[350px] object-contain mx-auto"
                />

                {/* View Button - Center Overlay */}
                <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                  <a
                    href={normalizeImageSrc(orderItem.payment_proof)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 rounded-full bg-white/90 text-dark flex items-center justify-center hover:bg-blue hover:text-white transition-all shadow-xl pointer-events-auto scale-90 group-hover:scale-100"
                    title="Lihat Penuh"
                  >
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      <polyline points="15 3 21 3 21 9" />
                      <line x1="10" y1="14" x2="21" y2="3" />
                    </svg>
                  </a>
                </div>

                {/* Delete Button - Highest Priority */}
                <button
                  type="button"
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();

                    const { supabase } = await import("@/lib/supabase");
                    const { error } = await supabase
                      .from("orders")
                      .update({ payment_proof: null })
                      .eq("id", orderId);

                    if (error) {
                      const toast = (await import("react-hot-toast")).default;
                      toast.error("Gagal menghapus: " + error.message);
                    } else {
                      try {
                        if (orderItem?.user_id) {
                          sessionStorage.removeItem(
                            `orders_list_cache_v1_${orderItem.user_id}`
                          );
                        }
                      } catch {
                        // Ignore storage errors
                      }
                    }
                  }}
                  className="absolute top-2 right-2 w-9 h-9 rounded-full bg-red text-white flex items-center justify-center hover:bg-red-600 transition-all shadow-xl z-[999] active:scale-95 cursor-pointer"
                  style={{ pointerEvents: "auto" }}
                  title="Hapus Foto"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <BankTransferInfo />
                <div className="bg-red/5 border-2 border-red/40 p-5 rounded-xl animate-pulse-slow">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red/10 flex items-center justify-center text-red mt-0.5">
                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                      >
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-black text-red mb-1 leading-tight uppercase tracking-tight">
                        Wajib foto bukti transfer setelah melakukan pemesanan agar pesanan dapat diproses
                      </p>
                      <p className="text-xs text-dark-4 font-medium leading-relaxed">
                        Pembayaran menggunakan metode Transfer Bank. Pesanan Anda{" "}
                        <span className="text-red font-bold">
                          TIDAK AKAN DIPROSES
                        </span>{" "}
                        sebelum bukti transfer diunggah dan diverifikasi.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5">
              <CameraProofCapture
                onUpload={handleUploadProof}
                confirmButtonText="Kirim Bukti Pembayaran"
              />
              <div className="flex items-center gap-2 mt-3 text-dark-5">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <p className="text-[11px] font-medium italic">
                  Pastikan gambar terlihat jelas untuk mempercepat verifikasi admin.
                </p>
              </div>
            </div>
          </div>
        )}

      {orderItem.payment_method === "invoice" && (
        <div className="w-full mt-5 bg-blue/5 p-4 sm:p-5 rounded-xl border border-blue/20">
          <p className="font-bold text-blue mb-1 flex items-center gap-2">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            Metode Invoice / Penagihan (B2B)
          </p>
          <p className="text-sm text-dark-4 leading-relaxed">
            Metode pembayaran khusus instansi/sekolah telah dipilih. Pesanan akan diproses dan faktur penagihan resmi akan dikirimkan kepada pihak terkait sesuai kesepakatan kerjasama.
          </p>
        </div>
      )}

      {orderItem.payment_method === "cash" && (
        <div className="w-full mt-5 bg-green-light-6 p-4 sm:p-5 rounded-xl border border-green/20">
          <p className="font-bold text-green mb-1 flex items-center gap-2">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            Metode Bayar di Tempat (COD)
          </p>
          <p className="text-sm text-green/80">
            Pesanan Anda akan diproses. Silakan datang langsung ke toko kami dan siapkan pembayaran tunai sebesar{" "}
            <strong>{formattedTotal}</strong> saat pengambilan pesanan. Tidak perlu mengunggah bukti transfer.
          </p>
        </div>
      )}
    </>
  );
};

export default OrderDetails;
