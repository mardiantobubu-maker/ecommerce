import React, { useState, useEffect } from "react";
import OrderActions from "./OrderActions";
import OrderModal, { SettlementUpdatePayload } from "./OrderModal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { supabase } from "@/lib/supabase";
import toast from "react-hot-toast";
import { translateError } from "@/lib/error-translator";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAppDispatch } from "@/redux/store";
import { addItemToCart } from "@/redux/features/cart-slice";
import { useCartSync } from "@/hooks/useCartSync";
import { resolveProductUnitWeightGrams } from "@/lib/product-weight";
import { normalizeImageSrc } from "@/lib/image-url";
import { getBookingDpState } from "@/lib/booking-dp";

export const ORDER_TABLE_GRID_CLASS =
  "hidden md:grid md:grid-cols-[84px_86px_minmax(132px,1.05fr)_minmax(100px,1.15fr)_122px_96px] lg:grid-cols-[104px_110px_minmax(160px,1fr)_minmax(150px,1.2fr)_144px_120px] md:gap-2.5 lg:gap-4 items-center md:px-5 lg:px-7.5";

const SingleOrder = ({ orderItem, isReturned = false, isLast = false }: any) => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { syncCartItemToSupabase } = useCartSync();
  const orderIdFromUrl = searchParams.get("id");

  const [showDetails, setShowDetails] = useState(orderIdFromUrl === orderItem.id);
  const [showEdit, setShowEdit] = useState(false);
  const [showSettlement, setShowSettlement] = useState(false);
  const [localSettlementUpdate, setLocalSettlementUpdate] =
    useState<Partial<SettlementUpdatePayload> | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setLocalSettlementUpdate(null);
  }, [
    orderItem.notes,
    orderItem.shipping_method,
    orderItem.shipping_cost,
    orderItem.courier,
    orderItem.total_amount,
  ]);

  useEffect(() => {
    if (orderIdFromUrl === orderItem.id) {
      setShowDetails(true);
    }
  }, [orderIdFromUrl, orderItem.id]);

  const toggleDetails = () => {
    setShowDetails(!showDetails);
  };

  const toggleEdit = () => {
    setShowEdit(!showEdit);
  };

  const toggleModal = (status: boolean) => {
    setShowDetails(status);
    setShowEdit(status);
    setShowSettlement(status);
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', orderItem.id);

    setIsDeleting(false);
    setShowDeleteConfirm(false);

    if (error) {
      toast.error("Gagal menghapus pesanan: " + translateError(error.message));
    } else {
      toast.success("Pesanan berhasil dihapus");
      window.location.reload();
    }
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  const handleReorder = async () => {
    // Fetch langsung dari Supabase untuk data terkini
    const { data: orderData } = await supabase
      .from('orders')
      .select('items')
      .eq('id', orderId)
      .single();

    const items = orderData?.items || [];

    if (items.length === 0) {
      toast.error("Tidak ada produk untuk dibeli ulang");
      return;
    }

    const productIds = Array.from(
      new Set(
        items
          .map((item: any) => item.id || item.product_id)
          .filter((id: any) => id !== null && id !== undefined && id !== "")
      )
    );
    const metaMap = new Map<string, { weight: number; image_url?: string }>();
    if (productIds.length > 0) {
      const { data: prodRows } = await supabase
        .from("products")
        .select("id, weight, image_url")
        .in("id", productIds);
      (prodRows || []).forEach((row: any) => {
        metaMap.set(String(row.id), {
          weight: resolveProductUnitWeightGrams(row.weight),
          image_url: normalizeImageSrc(row.image_url, ""),
        });
      });
    }

    for (const item of items) {
      const prodId = item.id || item.product_id;
      const meta = metaMap.get(String(prodId));
      const resolvedImg =
        meta?.image_url ||
        item.image_url ||
        item.imgs?.thumbnails?.[0] ||
        item.imgs?.previews?.[0];
      const cartPayload = {
        id: prodId,
        title: item.title || item.product_name || item.name || "Produk",
        price: item.price || item.discountedPrice || 0,
        discountedPrice: item.discountedPrice || item.price || 0,
        quantity: item.quantity || 1,
        weight: meta?.weight ?? resolveProductUnitWeightGrams(item.weight),
        color: item.color,
        sleeve: item.sleeve,
        fit: item.fit,
        variantBreakdown: item.variantBreakdown || item.variant_details,
        image_url: resolvedImg,
        imgs:
          resolvedImg
            ? { thumbnails: [resolvedImg], previews: [resolvedImg] }
            : item.imgs,
      };
      dispatch(addItemToCart(cartPayload));
      await syncCartItemToSupabase(cartPayload);
    }

    router.push("/cart");
  };

  // Handle data from Supabase (snake_case) or Mock (camelCase)
  const orderId = orderItem.id || orderItem.orderId || "";
  const createdAt = orderItem.created_at || orderItem.createdAt || "";
  const rawStatus = orderItem.status?.toLowerCase() || "pending";
  const status = isReturned ? "return" : rawStatus;
  const effectiveOrderItem = localSettlementUpdate
    ? { ...orderItem, ...localSettlementUpdate }
    : orderItem;
  const total = effectiveOrderItem.total_amount || effectiveOrderItem.total || "0";

  // Get product titles and counts
  // Data produk disimpan di kolom 'items' (JSONB) di tabel orders
  const items = orderItem.items || orderItem.order_items || [];
  const firstItemName = items[0]?.title || items[0]?.product_name || items[0]?.name || orderItem.title || "Pesanan Produk";
  const otherItemsCount = items.length > 1 ? items.length - 1 : 0;
  const title = otherItemsCount > 0 ? `${firstItemName} (+${otherItemsCount} produk lainnya)` : firstItemName;

  const formattedDate = createdAt ? new Date(createdAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }) : "-";

  const formattedTotal = typeof total === 'string' && total.startsWith('Rp')
    ? total
    : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(total));

  const dpState = getBookingDpState(effectiveOrderItem);
  const {
    isDpBooking,
    dpAmount: dpAmountNum,
    remainingAmount: remainingDpAmount,
    dpPercentLabel,
    isDpPaid,
    settlementProofUrl,
    dueDateLong,
    dueDateShort,
    daysLeft,
    isNearDue,
    isForfeited,
  } = dpState;
  const formatIdr = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  const canPayRemaining =
    isDpBooking &&
    isDpPaid &&
    !isForfeited &&
    ["pending", "on-hold", "processing"].includes(rawStatus);
  const showDpWarning =
    isDpBooking &&
    (isForfeited || ["pending", "on-hold", "processing"].includes(rawStatus));
  const dpBadgeLabel = isForfeited
    ? "DP Hangus"
    : `${isDpPaid ? "Sudah DP" : "DP"}${dpPercentLabel ? ` ${dpPercentLabel}` : ""}`;

  return (
    <>
      {/* Desktop & Tablet View Row */}
      <div
        className={`hidden md:block hover:bg-gray-2/30 transition-colors ${
          isLast ? "rounded-b-2xl" : "border-b border-gray-3"
        }`}
      >
        <div
          className={`${ORDER_TABLE_GRID_CLASS} ${
            showDpWarning ? "pt-4.5 lg:pt-5 pb-3" : "py-4.5 lg:py-5"
          }`}
        >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-blue whitespace-nowrap">
            #{orderId.slice(-8).toUpperCase()}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-sm text-dark-3 whitespace-nowrap">{formattedDate}</p>
        </div>

        <div className="min-w-0">
          <p
            className={`inline-flex items-center gap-1.5 text-[11px] lg:text-[12px] font-bold py-1 px-2.5 lg:px-3 rounded-full uppercase tracking-wider whitespace-nowrap ${status === "delivered" || status === "completed"
                ? "text-green bg-green/10"
                : status === "on-hold" || status === "pending"
                  ? "text-red bg-red/10"
                  : status === "return" || status === "returned"
                    ? "text-orange bg-orange/10"
                    : status === "processing" || status === "shipped" || status === "shipping"
                      ? "text-yellow bg-yellow/10"
                      : "text-dark-4 bg-gray-2"
              }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${status === "delivered" || status === "completed" ? "bg-green" :
                  status === "on-hold" || status === "pending" ? "bg-red" :
                    status === "return" || status === "returned" ? "bg-orange" :
                      status === "processing" || status === "shipped" || status === "shipping" ? "bg-yellow" : "bg-dark-4"
                }`}
              style={{ animation: 'pulse 0.8s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}
            ></span>
            {status === "delivered" || status === "completed" ? "Selesai" :
              status === "processing" ? "Diproses" :
                status === "pending" ? "Belum Bayar" :
                  status === "shipped" || status === "shipping" ? "Dikirim" :
                    status === "return" || status === "returned" ? "Pengembalian" :
                      status === "on-hold" ? "Ditahan" :
                        status === "canceled" || status === "cancelled" ? "Batal" : status}
          </p>
          {orderItem.payment_method === 'bank' && !orderItem.payment_proof && (status === 'pending' || status === 'on-hold') && (
            <span className="block text-[10px] lg:text-[11px] text-red font-black mt-1.5 tracking-tight leading-tight">BUKTI BELUM DIUNGGAH</span>
          )}
          {isDpBooking && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] lg:text-[11px] font-bold border whitespace-nowrap ${
                  isForfeited
                    ? "bg-red/10 text-red border-red/20"
                    : isDpPaid
                    ? "bg-blue/10 text-blue border-blue/20"
                    : "bg-orange/10 text-orange border-orange/20"
                }`}
              >
                {isForfeited ? "⚠ " : isDpPaid ? "✓ " : ""}
                {dpBadgeLabel}
              </span>
              {dueDateShort && !settlementProofUrl && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] lg:text-[11px] font-bold border whitespace-nowrap ${
                    isForfeited
                      ? "bg-red/10 text-red border-red/20"
                      : isNearDue
                      ? "bg-orange/10 text-orange border-orange/20"
                      : "bg-blue/10 text-blue border-blue/20"
                  }`}
                >
                  {isForfeited ? "Lewat Jatuh Tempo" : `Tempo: ${dueDateShort}`}
                </span>
              )}
              {settlementProofUrl && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] lg:text-[11px] font-bold border bg-green/10 text-green border-green/20 whitespace-nowrap">
                  ✓ Bukti Pelunasan
                </span>
              )}
            </div>
          )}
          {(status === 'canceled' || status === 'cancelled') && orderItem.cancellation_note && (
            <div className="mt-2 p-2 bg-red/5 rounded border border-red/10 w-full">
              <p className="text-[10px] font-bold text-red uppercase tracking-tight leading-snug">Alasan: {orderItem.cancellation_note}</p>
            </div>
          )}
          {(rawStatus === 'shipped' || rawStatus === 'shipping' || isReturned || status === 'return' || status === 'returned') && (orderItem.payment_method !== 'cash' || isReturned || status === 'return' || status === 'returned') && (
            <Link
              href={`/tracking?id=${orderId}`}
              className="inline-flex items-center gap-1.5 mt-2 bg-blue text-white text-[11px] font-bold px-3 py-1.5 rounded-lg hover:bg-blue-dark transition-all"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
              Lacak
            </Link>
          )}
          {!isReturned && (rawStatus === 'shipped' || rawStatus === 'shipping') && orderItem.payment_method === 'cash' && (
            <span className="inline-flex items-center gap-1.5 mt-2 bg-orange text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
              </svg>
              COD
            </span>
          )}
        </div>

        <div className="min-w-0">
          <p className="text-sm text-dark font-medium truncate" title={title}>{title}</p>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-bold text-dark whitespace-nowrap">{formattedTotal}</p>
          {isDpBooking && (
            <div
              className={`mt-1 rounded-md px-2 py-1 text-[10px] lg:text-[11px] leading-tight ${
                isForfeited ? "bg-red/5" : "bg-blue/5"
              }`}
            >
              <p
                className={`font-bold whitespace-nowrap ${
                  isForfeited ? "text-red line-through" : "text-blue"
                }`}
              >
                DP: {formatIdr(dpAmountNum)}
              </p>
              <p className="text-dark-4 font-medium whitespace-nowrap">
                Sisa: {formatIdr(remainingDpAmount)}
              </p>
            </div>
          )}
        </div>

        <div className="min-w-0 flex justify-end items-center gap-1.5">
          {canPayRemaining && (
            <button
              type="button"
              onClick={() => setShowSettlement(true)}
              className={`px-2.5 lg:px-3 py-1.5 rounded-lg text-[10px] lg:text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                settlementProofUrl
                  ? "bg-blue/10 text-blue hover:bg-blue hover:text-white"
                  : "bg-blue text-white hover:bg-blue-dark shadow-sm"
              }`}
            >
              {settlementProofUrl ? "Lihat Pelunasan" : "Bayar Sisa"}
            </button>
          )}
          {status !== "processing" && (
            <OrderActions
              toggleDetails={toggleDetails}
              handleDelete={handleDelete}
              handleReorder={handleReorder}
              orderId={orderId}
              status={status}
            />
          )}
        </div>
        </div>

        {showDpWarning && (
          <div className="px-5 lg:px-7.5 pb-4">
            <div
              className={`rounded-lg px-3.5 py-2 text-[11px] lg:text-xs leading-relaxed border ${
                settlementProofUrl
                  ? "bg-green/5 border-green/20 text-green"
                  : isForfeited
                  ? "bg-red/5 border-red/20 text-red"
                  : "bg-orange/5 border-orange/20 text-dark-3"
              }`}
            >
              {settlementProofUrl ? (
                <>
                  <strong className="font-bold">✓ Pelunasan Terkirim:</strong>{" "}
                  Bukti pelunasan sisa pembayaran sebesar{" "}
                  <strong>{formatIdr(remainingDpAmount)}</strong> telah kami
                  terima dan sedang menunggu verifikasi admin.
                </>
              ) : isForfeited ? (
                <>
                  <strong className="font-bold">⚠ DP Hangus:</strong> Batas waktu
                  pelunasan{dueDateLong ? ` (${dueDateLong})` : ""} telah
                  terlewati. Sesuai ketentuan Pre-Order, pesanan dianggap batal
                  otomatis dan DP tidak dapat dikembalikan.
                </>
              ) : (
                <>
                  <strong className="font-bold text-orange">⚠ Perhatian:</strong>{" "}
                  Mohon lunasi sisa pembayaran sebesar{" "}
                  <strong className="text-dark">
                    {formatIdr(remainingDpAmount)}
                  </strong>
                  {dueDateLong ? (
                    <>
                      {" "}
                      paling lambat <strong className="text-dark">{dueDateLong}</strong>
                      {daysLeft !== null && daysLeft >= 0
                        ? ` (sisa ${daysLeft} hari)`
                        : ""}
                    </>
                  ) : null}
                  . Melewati tanggal jatuh tempo tanpa pelunasan atau konfirmasi,
                  pesanan batal otomatis dan{" "}
                  <strong className="text-red">DP dinyatakan hangus</strong>.
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile View Card */}
      <div className="block md:hidden my-2">
        <div className="bg-white rounded-2xl border border-gray-3 shadow-sm px-5 py-5 flex flex-col gap-4">
          {/* Row 1: ID & Date */}
          <div className="flex justify-between items-start">
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-bold text-blue uppercase tracking-widest">
                #{orderId.slice(-8).toUpperCase()}
              </p>
              <p className="text-sm text-dark-4 font-medium">{formattedDate}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 text-[12px] font-bold py-0.5 px-2.5 rounded-full uppercase tracking-wider ${status === "delivered" || status === "completed"
                    ? "text-green bg-green/10"
                    : status === "on-hold" || status === "pending"
                      ? "text-red bg-red/10"
                      : status === "return" || status === "returned"
                        ? "text-orange bg-orange/10"
                        : status === "processing" || status === "shipped" || status === "shipping"
                          ? "text-yellow bg-yellow/10"
                          : "text-dark-4 bg-gray-2"
                  }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${status === "delivered" || status === "completed" ? "bg-green" :
                      status === "on-hold" || status === "pending" ? "bg-red" :
                        status === "return" || status === "returned" ? "bg-orange" :
                          status === "processing" || status === "shipped" || status === "shipping" ? "bg-yellow" : "bg-dark-4"
                    }`}
                  style={{ animation: 'pulse 0.8s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}
                ></span>
                {status === "delivered" || status === "completed" ? "Selesai" :
                  status === "processing" ? "Diproses" :
                    status === "pending" ? "Belum Bayar" :
                      status === "shipped" || status === "shipping" ? "Dikirim" :
                        status === "return" || status === "returned" ? "Pengembalian" :
                          status === "on-hold" ? "Ditahan" :
                            status === "canceled" || status === "cancelled" ? "Batal" : status}
              </span>
              {isDpBooking && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                    isForfeited
                      ? "bg-red/10 text-red border-red/20"
                      : isDpPaid
                      ? "bg-blue/10 text-blue border-blue/20"
                      : "bg-orange/10 text-orange border-orange/20"
                  }`}
                >
                  {isForfeited ? "⚠ " : isDpPaid ? "✓ " : ""}
                  {dpBadgeLabel}
                </span>
              )}
              {!isReturned && (rawStatus === 'shipped' || rawStatus === 'shipping') && orderItem.payment_method === 'cash' && (
                <span className="inline-flex items-center gap-1.5 mt-1 bg-orange text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
                  </svg>
                  COD
                </span>
              )}
            </div>
          </div>

          {/* Row 2: Product Name & Items */}
          <div>
            <p className="text-[12px] font-black text-dark-4 uppercase tracking-widest mb-2">Pesanan Produk</p>
            {items.length > 0 ? (
              <div className="space-y-2">
                {items.map((item: any, idx: number) => {
                  const itemName = item.title || item.product_name || item.name || "Produk";
                  const itemImg = item.image_url || item.imgs?.thumbnails?.[0] || item.imgs?.previews?.[0];
                  const itemPrice = item.discountedPrice || item.price || 0;
                  const itemQty = item.quantity || 1;
                  return (
                    <div key={idx} className="flex items-center gap-3 p-2.5 bg-gray-1 rounded-xl">
                      {itemImg && (
                        <img src={itemImg} alt={itemName} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-bold text-dark truncate">{itemName}</p>
                        <p className="text-[12px] text-[#212121]">
                          {itemQty} pcs
                          {item.color && ` · ${item.color}`}
                          {item.size && ` · ${item.size}`}
                          {item.sleeve && ` · ${item.sleeve}`}
                        </p>
                      </div>
                      <p className="text-[14px] font-bold text-dark whitespace-nowrap">
                        Rp{(itemPrice * itemQty).toLocaleString("id-ID")}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-custom-sm text-dark font-bold leading-snug">{title}</p>
            )}
            {orderItem.payment_method === 'bank' && !orderItem.payment_proof && (status === 'pending' || status === 'on-hold') && (
              <span className="inline-block text-[11px] text-red font-black tracking-tighter mt-2 bg-red/5 px-2 py-0.5 rounded">
                ⚠️ BUKTI PEMBAYARAN BELUM DIUNGGAH
              </span>
            )}
            {(status === 'canceled' || status === 'cancelled') && orderItem.cancellation_note && (
              <div className="mt-3 bg-red/5 p-3 rounded-xl border border-red/10 w-full">
                <p className="text-[11px] font-black text-red uppercase tracking-widest leading-normal">
                  Alasan Batal: {orderItem.cancellation_note}
                </p>
              </div>
            )}
          </div>

          {/* Row 3: Total & Actions */}
          <div className="flex flex-col gap-4 pt-3 border-t border-gray-2 mt-1">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-dark-4 font-bold uppercase tracking-wider mb-0.5">Total Pesanan</p>
                <p className="text-base font-black text-dark">
                  {formattedTotal}
                </p>
              </div>
            </div>

            {isDpBooking && (
              <div
                className={`border rounded-xl p-3 space-y-1.5 ${
                  isForfeited
                    ? "bg-red/5 border-red/20"
                    : "bg-blue/5 border-blue/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-black uppercase tracking-wider ${
                      isForfeited ? "text-red" : "text-blue"
                    }`}
                  >
                    {isForfeited
                      ? "Pre-Order · DP Hangus"
                      : `Pre-Order · ${isDpPaid ? "Sudah DP" : "Menunggu DP"}${
                          dpPercentLabel ? ` (${dpPercentLabel})` : ""
                        }`}
                  </span>
                  {!isForfeited && isDpPaid && (
                    <span className="text-[10px] font-bold text-green bg-green/10 px-2 py-0.5 rounded-full">
                      {rawStatus === "pending" || rawStatus === "on-hold"
                        ? "Bukti Terkirim"
                        : "Terverifikasi"}
                    </span>
                  )}
                </div>
                {orderItem.booking_period && (
                  <p className="text-[11px] text-dark-4 font-medium">
                    Jadwal: {orderItem.booking_period}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs pt-1 border-t border-blue/10">
                  <span className="text-dark-4">
                    {isDpPaid ? "DP Dibayar" : "Nilai DP"}
                  </span>
                  <span
                    className={`font-bold ${
                      isForfeited ? "text-red line-through" : "text-blue"
                    }`}
                  >
                    {formatIdr(dpAmountNum)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-dark-4">Sisa Pelunasan</span>
                  <span className="font-bold text-dark">
                    {formatIdr(remainingDpAmount)}
                  </span>
                </div>
                {dueDateShort && (
                  <p
                    className={`text-[11px] font-semibold pt-1 border-t border-blue/10 ${
                      isForfeited
                        ? "text-red"
                        : isNearDue
                        ? "text-orange"
                        : "text-dark-4"
                    }`}
                  >
                    {isForfeited
                      ? `Melewati jatuh tempo (${dueDateShort}). DP dinyatakan hangus.`
                      : `Jatuh tempo: ${dueDateShort}${
                          daysLeft !== null && daysLeft >= 0
                            ? ` (sisa ${daysLeft} hari)`
                            : ""
                        } — melewati batas ini, DP hangus.`}
                  </p>
                )}
              </div>
            )}

            {canPayRemaining && (
              <button
                type="button"
                onClick={() => setShowSettlement(true)}
                className={`w-full text-sm font-bold px-4 py-2.5 rounded-lg transition-all text-center ${
                  settlementProofUrl
                    ? "bg-blue/10 text-blue hover:bg-blue hover:text-white"
                    : "bg-blue text-white hover:bg-blue-dark shadow-sm"
                }`}
              >
                {settlementProofUrl
                  ? "Lihat Bukti Pelunasan"
                  : `Bayar Sisa (${formatIdr(remainingDpAmount)})`}
              </button>
            )}

            {rawStatus !== "processing" && rawStatus !== "shipped" && rawStatus !== "shipping" && (
              <div
                className={`grid gap-3 ${
                  status === "pending" || status === "on-hold"
                    ? "grid-cols-1"
                    : "grid-cols-2"
                }`}
              >
                <button
                  onClick={toggleDetails}
                  className="w-full bg-blue/10 text-blue text-sm font-bold px-4 py-2.5 rounded-lg hover:bg-blue hover:text-white transition-all text-center"
                >
                  {status === "pending" || status === "on-hold" ? "Bukti Pembayaran" : "Lihat Detail"}
                </button>
                {status !== "pending" && status !== "on-hold" && (
                  <button
                    onClick={handleReorder}
                    className="w-full bg-blue text-white text-sm font-bold px-4 py-2.5 rounded-lg hover:bg-blue-dark transition-all flex items-center justify-center gap-2"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M3 21v-5h5" />
                    </svg>
                    Beli Lagi
                  </button>
                )}
              </div>
            )}

            {(rawStatus === 'shipped' || rawStatus === 'shipping' || isReturned || status === 'return' || status === 'returned') && (orderItem.payment_method !== 'cash' || isReturned || status === 'return' || status === 'returned') && (
              <Link
                href={`/tracking?id=${orderId}`}
                className="w-full flex items-center justify-center gap-2 bg-blue text-white text-sm font-bold px-4 py-2.5 rounded-lg hover:bg-blue-dark transition-all"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
                Lacak
              </Link>
            )}
          </div>
        </div>
      </div>

      <OrderModal
        showDetails={showDetails}
        showEdit={showEdit}
        showSettlement={showSettlement}
        toggleModal={toggleModal}
        onSettlementUploaded={(updated: SettlementUpdatePayload) =>
          setLocalSettlementUpdate(updated)
        }
        order={{
          ...effectiveOrderItem,
          orderId,
          createdAt: formattedDate,
          status,
          total: formattedTotal,
          title
        }}
      />

      <ConfirmDeleteModal
        isOpen={showDeleteConfirm}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        isLoading={isDeleting}
      />
    </>
  );
};

export default SingleOrder;
