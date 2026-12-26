import React, { useEffect } from "react";
import OrderDetails from "./OrderDetails";
import EditOrder from "./EditOrder";
import BankTransferInfo from "../Common/BankTransferInfo";
import CameraProofCapture from "./CameraProofCapture";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { formatRupiah } from "@/utils/kodiPricing";
import {
  appendSettlementProofToNotes,
  getBookingDpState,
} from "@/lib/booking-dp";

const SettlementPaymentContent = ({
  order,
  toggleModal,
  onSettlementUploaded,
}: {
  order: any;
  toggleModal: (status: boolean) => void;
  onSettlementUploaded?: (proofUrl: string) => void;
}) => {
  const orderId = String(order?.orderId || order?.id || "");
  const shortOrderId = orderId ? orderId.slice(-8).toUpperCase() : "...";
  const dpState = getBookingDpState(order);

  const handleUploadSettlement = async (file: Blob) => {
    const { supabase } = await import("@/lib/supabase");
    const toast = (await import("react-hot-toast")).default;

    const loadingToast = toast.loading("Mengunggah bukti pelunasan...");
    try {
      const contentType = file.type || "image/webp";
      const fileExt =
        contentType === "image/png"
          ? "png"
          : contentType === "image/jpeg"
          ? "jpg"
          : "webp";
      const fileName = `settlement-proofs/${orderId}-${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from("payment-proofs")
        .upload(fileName, file, { contentType });

      if (error) throw error;

      const {
        data: { publicUrl },
      } = supabase.storage.from("payment-proofs").getPublicUrl(data.path);

      const updatedNotes = appendSettlementProofToNotes(order?.notes, publicUrl);
      const { error: updateError } = await supabase
        .from("orders")
        .update({ notes: updatedNotes })
        .eq("id", orderId);

      if (updateError) throw updateError;

      try {
        if (order?.user_id) {
          sessionStorage.removeItem(`orders_list_cache_v1_${order.user_id}`);
        }
      } catch {
        // Ignore storage errors
      }

      toast.success("Bukti pelunasan berhasil dikirim!", { id: loadingToast });
      onSettlementUploaded?.(publicUrl);
      toggleModal(false);
    } catch (err: any) {
      toast.error("Gagal mengunggah: " + (err?.message || "Terjadi kesalahan"), {
        id: loadingToast,
      });
      throw err;
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-blue/20 bg-blue/5 p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-black uppercase tracking-wider text-blue">
            Pesanan #{shortOrderId}
          </p>
          {dpState.dueDateShort && (
            <span className="text-[11px] font-semibold text-orange bg-orange/10 px-2.5 py-0.5 rounded-full">
              Jatuh Tempo: {dpState.dueDateShort}
            </span>
          )}
        </div>
        {order?.booking_period && (
          <p className="text-xs text-dark-4">
            Jadwal Pengiriman:{" "}
            <span className="font-semibold text-dark">{order.booking_period}</span>
          </p>
        )}
        <div className="pt-2 border-t border-blue/10 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-dark-4">Total Pesanan</span>
            <span className="font-semibold text-dark">
              {formatRupiah(Number(order?.total_amount || 0))}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-dark-4">
              DP Dibayar {dpState.dpPercentLabel ? `(${dpState.dpPercentLabel})` : ""}
            </span>
            <span className="font-semibold text-green">
              - {formatRupiah(dpState.dpAmount)}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-blue/10 text-base">
            <span className="font-bold text-dark">Sisa Pelunasan</span>
            <span className="font-black text-blue">
              {formatRupiah(dpState.remainingAmount)}
            </span>
          </div>
        </div>
      </div>

      {dpState.settlementProofUrl ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-green/20 bg-green/5 p-3 text-xs font-semibold text-green">
            ✓ Bukti pelunasan sudah dikirim dan sedang menunggu verifikasi admin.
          </div>
          <div className="overflow-hidden rounded-xl border border-gray-2 bg-gray-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dpState.settlementProofUrl}
              alt="Bukti Pelunasan"
              className="w-full h-auto max-h-[320px] object-contain mx-auto"
            />
          </div>
          <a
            href={dpState.settlementProofUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-xl bg-blue/10 text-blue text-xs font-bold hover:bg-blue hover:text-white transition-all"
          >
            Lihat Bukti Penuh →
          </a>
        </div>
      ) : (
        <div className="space-y-3">
          <BankTransferInfo compact />
          <div className="rounded-xl bg-orange/5 border border-orange/20 p-3 text-xs text-dark-3 leading-relaxed">
            <strong className="text-orange">⚠ Petunjuk:</strong> Transfer sisa
            pembayaran sebesar{" "}
            <strong className="text-dark">
              {formatRupiah(dpState.remainingAmount)}
            </strong>{" "}
            ke rekening di atas, lalu foto bukti transfer menggunakan kamera.
          </div>
          <CameraProofCapture
            onUpload={handleUploadSettlement}
            confirmButtonText="Kirim Bukti Pelunasan"
            previewAlt="Preview Bukti Pelunasan"
          />
        </div>
      )}
    </div>
  );
};

const OrderModal = ({
  showDetails,
  showEdit,
  showSettlement,
  toggleModal,
  order,
  onSettlementUploaded,
}: any) => {
  const isOpen = Boolean(showDetails || showEdit || showSettlement);
  const status = String(order?.status || "").toLowerCase();
  const isPaymentProofMode = status === "pending" || status === "on-hold";
  useLockBodyScroll(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggleModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, toggleModal]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#000]/50 backdrop-blur-[2px] p-3 sm:p-6 overscroll-contain"
      onClick={() => toggleModal(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="shadow-7 relative w-full max-w-[600px] max-h-[90dvh] rounded-[16px] bg-white flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-gray-2 shrink-0 bg-white">
          <h3 className="text-base sm:text-lg font-bold text-dark">
            {showSettlement
              ? "Pelunasan Sisa Pembayaran"
              : showDetails
              ? isPaymentProofMode
                ? "Bukti Pembayaran"
                : "Detail Transaksi"
              : "Edit Pesanan"}
          </h3>
          <button
            type="button"
            onClick={() => toggleModal(false)}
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

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {showSettlement && (
            <SettlementPaymentContent
              order={order}
              toggleModal={toggleModal}
              onSettlementUploaded={onSettlementUploaded}
            />
          )}

          {showDetails && !showSettlement && (
            <OrderDetails orderItem={order} toggleModal={toggleModal} />
          )}

          {showEdit && !showSettlement && (
            <EditOrder order={order} toggleModal={toggleModal} />
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderModal;
