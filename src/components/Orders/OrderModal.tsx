import React, { useEffect, useMemo, useState } from "react";
import OrderDetails from "./OrderDetails";
import EditOrder from "./EditOrder";
import BankTransferInfo from "../Common/BankTransferInfo";
import CameraProofCapture from "./CameraProofCapture";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { formatRupiah } from "@/utils/kodiPricing";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";
import type { ShippingServiceOption } from "@/lib/rajaongkir";
import {
  appendSettlementProofToNotes,
  getBookingDpState,
} from "@/lib/booking-dp";

interface SettlementCourierOption {
  id: string;
  label: string;
  subLabel: string;
  estimasi: string;
  price: number;
  service: string;
  services?: ShippingServiceOption[];
  logo: string;
  logoColor: string;
}

const DEFAULT_SETTLEMENT_COURIERS: SettlementCourierOption[] = [
  {
    id: "jne",
    label: "JNE",
    subLabel: "Reguler",
    estimasi: "2-3 hari",
    price: 20000,
    service: "REG",
    logo: "JNE",
    logoColor: "bg-[#00529C]/5 border border-[#00529C]/30 text-[#00529C]",
  },
  {
    id: "jnt",
    label: "J&T",
    subLabel: "Express",
    estimasi: "1-2 hari",
    price: 18000,
    service: "EZ",
    logo: "J&T",
    logoColor: "bg-[#ED1C24]/5 border border-[#ED1C24]/30 text-[#ED1C24]",
  },
  {
    id: "sicepat",
    label: "SiCepat",
    subLabel: "REG",
    estimasi: "2-3 hari",
    price: 19000,
    service: "REG",
    logo: "SiCepat",
    logoColor: "bg-[#F15A24]/5 border border-[#F15A24]/30 text-[#F15A24]",
  },
  {
    id: "anteraja",
    label: "Anteraja",
    subLabel: "Reguler",
    estimasi: "2-4 hari",
    price: 17000,
    service: "REG",
    logo: "Anteraja",
    logoColor: "bg-[#E91E63]/5 border border-[#E91E63]/30 text-[#E91E63]",
  },
];

export interface SettlementUpdatePayload {
  notes: string;
  shipping_method: string;
  shipping_cost: number;
  courier: string;
  total_amount: number;
}

const SettlementPaymentContent = ({
  order,
  toggleModal,
  onSettlementUploaded,
}: {
  order: any;
  toggleModal: (status: boolean) => void;
  onSettlementUploaded?: (updated: SettlementUpdatePayload) => void;
}) => {
  const orderId = String(order?.orderId || order?.id || "");
  const shortOrderId = orderId ? orderId.slice(-8).toUpperCase() : "...";
  const dpState = getBookingDpState(order);

  const orderItems = useMemo(
    () =>
      Array.isArray(order?.items)
        ? order.items
        : Array.isArray(order?.order_items)
        ? order.order_items
        : [],
    [order?.items, order?.order_items]
  );

  const totalWeightGrams = useMemo(() => {
    const sum = orderItems.reduce((acc: number, item: any) => {
      const qty = Math.max(0, Number(item?.quantity || 0));
      return acc + resolveProductUnitWeightGrams(item?.weight) * qty;
    }, 0);
    return sum > 0 ? sum : 1000;
  }, [orderItems]);

  const billableKg = Math.max(1, Math.ceil(totalWeightGrams / 1000));
  const [courierOptions, setCourierOptions] = useState<
    SettlementCourierOption[]
  >(DEFAULT_SETTLEMENT_COURIERS);
  const [selectedCourierId, setSelectedCourierId] = useState<string>("");
  const [loadingRates, setLoadingRates] = useState(false);
  const [rateSource, setRateSource] = useState<"rajaongkir" | "fallback" | null>(
    null
  );
  const [destinationLabel, setDestinationLabel] = useState<string>("");

  useEffect(() => {
    if (dpState.settlementProofUrl) return;
    const destination = order?.shipping_address;
    if (
      !destination ||
      (!destination.kota && !destination.kodePos && !destination.kecamatan)
    ) {
      return;
    }

    const controller = new AbortController();
    const loadRates = async () => {
      setLoadingRates(true);
      try {
        const res = await fetch("/api/shipping/cost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            destination,
            weight: totalWeightGrams,
            items: orderItems.map((i: any) => ({
              id: i?.id ?? i?.product_id,
              quantity: i?.quantity,
              weight: i?.weight,
            })),
            couriers: ["jne", "jnt", "sicepat", "anteraja"],
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const apiOptions = data?.options || {};
        setRateSource(data?.source === "rajaongkir" ? "rajaongkir" : "fallback");
        if (data?.destinationLabel) setDestinationLabel(data.destinationLabel);

        setCourierOptions(
          DEFAULT_SETTLEMENT_COURIERS.map((opt) => {
            const apiOpt = apiOptions[opt.id];
            if (!apiOpt) return opt;
            const services: ShippingServiceOption[] = Array.isArray(
              apiOpt.services
            )
              ? apiOpt.services
              : [];
            const chosen =
              services.find((s) => s.service === apiOpt.service) || services[0];
            return {
              ...opt,
              price: chosen?.cost ?? Number(apiOpt.cost || opt.price),
              estimasi: chosen?.etd || apiOpt.estimasi || opt.estimasi,
              service: chosen?.service || apiOpt.service || opt.service,
              subLabel: chosen?.service || apiOpt.service || opt.subLabel,
              services,
            };
          })
        );
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          console.error("Gagal memuat ongkir pelunasan:", err);
        }
      } finally {
        if (!controller.signal.aborted) setLoadingRates(false);
      }
    };

    loadRates();
    return () => controller.abort();
  }, [
    dpState.settlementProofUrl,
    order?.shipping_address,
    orderItems,
    totalWeightGrams,
  ]);

  const selectedCourier =
    courierOptions.find((c) => c.id === selectedCourierId) || null;
  const existingShippingCost = Number(order?.shipping_cost || 0);
  const baseTotalAmount = Math.max(
    0,
    Number(order?.total_amount || 0) - existingShippingCost
  );
  const remainingProductAmount = Math.max(0, baseTotalAmount - dpState.dpAmount);
  const activeShippingCost = dpState.settlementProofUrl
    ? existingShippingCost
    : selectedCourier?.price ?? 0;
  const totalSettlementAmount = remainingProductAmount + activeShippingCost;
  const newOrderTotal = baseTotalAmount + activeShippingCost;

  const handleSelectServiceTier = (
    courierId: string,
    svc: ShippingServiceOption
  ) => {
    setCourierOptions((prev) =>
      prev.map((item) =>
        item.id !== courierId
          ? item
          : {
              ...item,
              price: svc.cost,
              estimasi: svc.etd,
              service: svc.service,
              subLabel: svc.service,
            }
      )
    );
    setSelectedCourierId(courierId);
  };

  const handleUploadSettlement = async (file: Blob) => {
    const { supabase } = await import("@/lib/supabase");
    const toast = (await import("react-hot-toast")).default;

    if (!selectedCourier) {
      toast.error("Pilih kurir pengiriman terlebih dahulu.");
      throw new Error("Kurir pengiriman belum dipilih");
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
      const fileName = `settlement-proofs/${orderId}-${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from("payment-proofs")
        .upload(fileName, file, { contentType });

      if (error) throw error;

      const {
        data: { publicUrl },
      } = supabase.storage.from("payment-proofs").getPublicUrl(data.path);

      const updatedNotes = appendSettlementProofToNotes(order?.notes, publicUrl);
      const formattedCourier = selectedCourier.service
        ? `${selectedCourier.label} (${selectedCourier.service})`
        : selectedCourier.label;
      const updatedPayload: SettlementUpdatePayload = {
        notes: updatedNotes,
        shipping_method: selectedCourier.id,
        shipping_cost: selectedCourier.price,
        courier: formattedCourier,
        total_amount: newOrderTotal,
      };

      const { error: updateError } = await supabase
        .from("orders")
        .update(updatedPayload)
        .eq("id", orderId);

      if (updateError) throw updateError;

      try {
        if (order?.user_id) {
          sessionStorage.removeItem(`orders_list_cache_v1_${order.user_id}`);
        }
      } catch {
        // Ignore storage errors
      }

      toast.success("Bukti pelunasan & kurir berhasil disimpan!", {
        id: loadingToast,
      });
      onSettlementUploaded?.(updatedPayload);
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
      {/* Step 1: Courier Selection (only before proof is uploaded) */}
      {!dpState.settlementProofUrl && (
        <div className="rounded-xl border border-gray-2 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-blue">
                1. Pilih Kurir Pengiriman <span className="text-red">*</span>
              </p>
              <p className="text-[11px] text-dark-4 mt-0.5">
                {destinationLabel
                  ? `Tujuan: ${destinationLabel} · ${billableKg} Kg`
                  : order?.shipping_address?.kota
                  ? `Tujuan: ${[
                      order.shipping_address.kecamatan,
                      order.shipping_address.kota,
                    ]
                      .filter(Boolean)
                      .join(", ")} · ${billableKg} Kg`
                  : `Total berat estimasi: ${billableKg} Kg`}
              </p>
            </div>
            {loadingRates ? (
              <span className="text-[10px] font-bold text-blue bg-blue/5 px-2.5 py-1 rounded-full">
                Cek Ongkir...
              </span>
            ) : rateSource ? (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                  rateSource === "rajaongkir"
                    ? "bg-green/10 text-green"
                    : "bg-orange/10 text-orange"
                }`}
              >
                {rateSource === "rajaongkir"
                  ? "Tarif Live RajaOngkir"
                  : "Estimasi Tarif"}
              </span>
            ) : null}
          </div>

          <div className="space-y-2">
            {courierOptions.map((opt) => {
              const isSelected = selectedCourierId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`rounded-xl border-2 p-3 transition-all cursor-pointer ${
                    isSelected
                      ? "border-blue bg-blue/5"
                      : "border-gray-2 bg-white hover:border-gray-3"
                  }`}
                  onClick={() => setSelectedCourierId(opt.id)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-4 w-4 items-center justify-center rounded-full border-2 shrink-0 ${
                          isSelected ? "border-blue" : "border-gray-4"
                        }`}
                      >
                        {isSelected && (
                          <div className="h-2 w-2 rounded-full bg-blue" />
                        )}
                      </div>
                      <div
                        className={`min-w-[54px] h-8 px-1.5 ${opt.logoColor} rounded flex items-center justify-center font-black italic text-xs shrink-0 uppercase`}
                      >
                        {opt.logo}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-dark leading-tight">
                          {opt.label}{" "}
                          <span className="text-xs font-medium text-dark-4">
                            ({opt.subLabel})
                          </span>
                        </p>
                        <p className="text-[11px] text-dark-4">
                          Estimasi {opt.estimasi}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-black text-dark whitespace-nowrap">
                      {formatRupiah(opt.price)}
                    </p>
                  </div>

                  {isSelected && opt.services && opt.services.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-blue/10">
                      {opt.services.map((svc) => (
                        <button
                          key={svc.service}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectServiceTier(opt.id, svc);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                            opt.service === svc.service
                              ? "bg-blue text-white border-blue"
                              : "bg-white text-dark-4 border-gray-3 hover:border-blue/40"
                          }`}
                        >
                          {svc.service} · {formatRupiah(svc.cost)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Payment Summary */}
      <div className="rounded-xl border border-blue/20 bg-blue/5 p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-black uppercase tracking-wider text-blue">
            Pesanan #{shortOrderId}
          </p>
          {dpState.dueDateShort && !dpState.settlementProofUrl && (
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
            <span className="text-dark-4">Total Produk</span>
            <span className="font-semibold text-dark">
              {formatRupiah(baseTotalAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-dark-4">
              DP Dibayar{" "}
              {dpState.dpPercentLabel ? `(${dpState.dpPercentLabel})` : ""}
            </span>
            <span className="font-semibold text-green">
              - {formatRupiah(dpState.dpAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-dark-4">
              Ongkos Kirim{" "}
              {dpState.settlementProofUrl && order?.courier
                ? `(${order.courier})`
                : selectedCourier
                ? `(${selectedCourier.label} ${selectedCourier.service})`
                : ""}
            </span>
            <span className="font-semibold text-dark">
              {dpState.settlementProofUrl || selectedCourier
                ? formatRupiah(activeShippingCost)
                : "Pilih kurir"}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-blue/10 text-base">
            <span className="font-bold text-dark">Total Transfer Pelunasan</span>
            <span className="font-black text-blue">
              {dpState.settlementProofUrl || selectedCourier
                ? formatRupiah(totalSettlementAmount)
                : formatRupiah(remainingProductAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Step 2: Upload Settlement Proof */}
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
      ) : selectedCourier ? (
        <div className="space-y-3">
          <p className="text-xs font-black uppercase tracking-wider text-blue">
            2. Transfer & Unggah Bukti Pelunasan
          </p>
          <BankTransferInfo compact />
          <div className="rounded-xl bg-orange/5 border border-orange/20 p-3 text-xs text-dark-3 leading-relaxed">
            <strong className="text-orange">⚠ Petunjuk:</strong> Transfer total
            pelunasan sebesar{" "}
            <strong className="text-dark">
              {formatRupiah(totalSettlementAmount)}
            </strong>{" "}
            (sudah termasuk ongkir {selectedCourier.label}{" "}
            {selectedCourier.service}) ke rekening di atas, lalu foto bukti
            transfer menggunakan kamera.
          </div>
          <CameraProofCapture
            onUpload={handleUploadSettlement}
            confirmButtonText="Kirim Bukti Pelunasan"
            previewAlt="Preview Bukti Pelunasan"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-blue/20 bg-blue/5 p-4 text-center text-xs font-semibold text-blue">
          Pilih kurir pengiriman di atas terlebih dahulu untuk menghitung total
          transfer & mengunggah bukti pelunasan.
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
