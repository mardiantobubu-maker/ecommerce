"use client";
// Vercel trigger commit - 2026-05-04
import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import toast from "react-hot-toast";
import { translateError } from "@/lib/error-translator";
import { getBookingDpState } from "@/lib/booking-dp";
import { getCourierBadgeClasses } from "@/lib/courier-tracking";
import { normalizeImageSrc } from "@/lib/image-url";

const AdminOrders = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [returnsByOrderId, setReturnsByOrderId] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelingOrderId, setCancelingOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const fetchAllOrders = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const [response, returnsRes] = await Promise.all([
        fetch('/api/admin/orders', { cache: 'no-store' }),
        fetch('/api/admin/returns', { cache: 'no-store' }).catch(() => null),
      ]);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Gagal mengambil data");
      }
      const data = await response.json();
      setOrders(data || []);
      if (returnsRes && returnsRes.ok) {
        const returnsData = await returnsRes.json();
        const mapped: Record<string, any> = {};
        (returnsData || []).forEach((item: any) => {
          if (item?.order_id && !mapped[item.order_id]) {
            mapped[item.order_id] = item;
          }
        });
        setReturnsByOrderId(mapped);
      }
    } catch (err: any) {
      console.error("Fetch all orders failed:", err);
      if (!isSilent) toast.error("Gagal mengambil data pesanan: " + translateError(err.message));
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    
    const fetchOrdersSafe = async (isSilent = false) => {
      if (!isSilent) setLoading(true);
      try {
        const [response, returnsRes] = await Promise.all([
          fetch('/api/admin/orders', { cache: 'no-store' }),
          fetch('/api/admin/returns', { cache: 'no-store' }).catch(() => null),
        ]);
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Gagal mengambil data");
        }
        const data = await response.json();
        if (isMounted) {
          setOrders(data || []);
          if (returnsRes && returnsRes.ok) {
            const returnsData = await returnsRes.json();
            const mapped: Record<string, any> = {};
            (returnsData || []).forEach((item: any) => {
              if (item?.order_id && !mapped[item.order_id]) {
                mapped[item.order_id] = item;
              }
            });
            setReturnsByOrderId(mapped);
          }
        }
      } catch (err: any) {
        console.error("Fetch all orders failed:", err);
        if (!isSilent && isMounted) toast.error("Gagal mengambil data pesanan: " + translateError(err.message));
      } finally {
        if (!isSilent && isMounted) setLoading(false);
      }
    };

    fetchOrdersSafe();

    // Fallback polling (10 seconds)
    const pollInterval = setInterval(() => {
      if (isMounted) fetchOrdersSafe(true);
    }, 10000);

    const handleOrdersUpdated = () => {
      if (isMounted) fetchOrdersSafe(true);
    };
    window.addEventListener("admin:orders-updated", handleOrdersUpdated);

    const channel = supabase
      .channel('admin_orders_realtime_v3') // Increment version to avoid collision
      .on(
        'postgres_changes',
        {
          event: '*', 
          schema: 'public',
          table: 'orders',
        },
        (payload) => {
          if (!isMounted) return;
          console.log("Realtime Order Update:", payload);
          fetchOrdersSafe(true);
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      window.removeEventListener("admin:orders-updated", handleOrdersUpdated);
      supabase.removeChannel(channel);
    };
  }, []);

  const updateStatus = async (id: string, newStatus: string, note?: string) => {
    try {
      const response = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus, cancellation_note: note })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Gagal update status");
      }

      toast.success("Status pesanan diperbarui!");
      await fetchAllOrders(true);
    } catch (err: any) {
      toast.error(translateError(err.message));
    }
  };

  const handlePrintResi = (o: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error("Popup print diblokir browser. Izinkan popup untuk mencetak resi.");
      return;
    }

    const escapeHtml = (value: unknown) =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formatKodiCount = (pcs: number) =>
      Number((pcs / 20).toFixed(2)).toLocaleString('id-ID');

    const formatQty = (pcs: number) => {
      const safePcs = Math.max(0, Number(pcs) || 0);
      if (safePcs >= 20) {
        return `${formatKodiCount(safePcs)} Kodi (${safePcs.toLocaleString('id-ID')} pcs)`;
      }
      return `${safePcs.toLocaleString('id-ID')} pcs`;
    };

    const items = Array.isArray(o.items) ? o.items : [];
    const totalPcs = items.reduce(
      (acc: number, curr: any) => acc + (Number(curr?.quantity) || 0),
      0
    );
    const totalQtyLabel =
      totalPcs >= 20
        ? `${formatKodiCount(totalPcs)} KODI (${totalPcs.toLocaleString('id-ID')} PCS)`
        : `${totalPcs.toLocaleString('id-ID')} PCS`;

    const shortOrderId = String(o.id || '').slice(-6).toUpperCase();
    const resiNumber = String(o.tracking_number || '').trim() || `#${shortOrderId}`;
    const dpState = getBookingDpState(o);

    let statusBadge = 'TRANSFER BANK';
    if (o.payment_method === 'invoice') {
      statusBadge =
        o.status === 'delivered' || o.status === 'shipping' || o.status === 'processing'
          ? 'LUNAS / B2B'
          : 'B2B INVOICE';
    } else if (o.payment_method === 'cash') {
      statusBadge = o.shipping_method === 'free' ? 'COD / TOKO' : 'BAYAR COD';
    } else if (o.is_booking && o.dp_option !== 'lunas') {
      statusBadge =
        dpState.settlementProofUrl || o.status === 'delivered' || o.status === 'shipping'
          ? 'LUNAS / PO'
          : 'BELUM LUNAS / DP';
    } else if (o.status !== 'pending' && o.status !== 'canceled') {
      statusBadge = 'LUNAS / TRANSFER';
    } else if (o.status === 'pending') {
      statusBadge = 'BELUM BAYAR';
    }

    const courierLabel =
      String(o.courier || '').trim() ||
      (o.shipping_method === 'free'
        ? 'Ambil di Toko'
        : o.shipping_method === 'dp_pending'
        ? 'Ditentukan Saat Pelunasan'
        : String(o.shipping_method || '-').toUpperCase());

    const recipientName = String(
      o.shipping_address?.recipientName || o.profiles?.full_name || 'Pelanggan'
    ).trim();
    const recipientDisplay = recipientName;
    const recipientPhone = String(
      o.shipping_address?.phone || o.profiles?.whatsapp || '-'
    ).trim();

    const addressParts = [
      o.shipping_address?.streetAddress,
      o.shipping_address?.kelurahan,
      o.shipping_address?.kecamatan,
      o.shipping_address?.kota,
      o.shipping_address?.provinsi,
      o.shipping_address?.kodePos,
    ]
      .map((part) => String(part || '').trim())
      .filter(Boolean);
    const fullAddress =
      addressParts.length > 0
        ? addressParts.join(', ')
        : o.shipping_method === 'free'
        ? 'Ambil di Toko — Jl. Ulujami Raya, Gg. Rajai II Blk. F No.70, Ulujami, Pesanggrahan, Jakarta Selatan 12250'
        : '-';

    const receiptItems = items.map((item: any) => {
      const title = String(item?.title || item?.product_name || item?.name || 'Produk').trim();
      const titleLower = title.toLowerCase();
      const extraParts: string[] = [];
      const color = String(item?.color || '').trim();
      const sleeve = String(item?.sleeve || '').trim();
      if (color && !titleLower.includes(color.toLowerCase())) {
        extraParts.push(color);
      }
      if (sleeve && !titleLower.includes(sleeve.toLowerCase())) {
        extraParts.push(sleeve);
      }

      const breakdown = item?.variantBreakdown || item?.variant_details;
      const breakdownSizes =
        breakdown && typeof breakdown === 'object'
          ? Array.from(
              new Set(
                Object.entries(breakdown)
                  .filter(([, qty]) => Number(qty) > 0)
                  .map(([key]) => String(key).split('-')[0].trim())
                  .filter(Boolean)
              )
            )
          : [];
      const legacySize = String(item?.size || '').trim();
      const sizeText =
        breakdownSizes.length > 0
          ? `Uk. ${breakdownSizes.join(', ')}`
          : legacySize
          ? /^uk\.?\s/i.test(legacySize)
            ? legacySize
            : `Uk. ${legacySize}`
          : '';

      const baseName = [title, ...extraParts].filter(Boolean).join(' ');
      const displayName = sizeText ? `${baseName} (${sizeText})` : baseName;
      const qty = Number(item?.quantity) || 0;

      return {
        displayName,
        qtyLabel: formatQty(qty),
      };
    });

    const itemsRowsHtml =
      receiptItems.length > 0
        ? receiptItems
            .map(
              (item: { displayName: string; qtyLabel: string }, idx: number) => `
                <tr>
                  <td class="col-item">${idx + 1}. ${escapeHtml(item.displayName)}</td>
                  <td class="col-qty">${escapeHtml(item.qtyLabel)}</td>
                </tr>
              `
            )
            .join('')
        : `
          <tr>
            <td class="col-item" colspan="2" style="text-align: center; color: #64748b;">Tidak ada rincian barang.</td>
          </tr>
        `;

    const receiptData = {
      shortOrderId,
      resiNumber,
      fileRef:
        resiNumber.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') ||
        shortOrderId,
      statusBadge,
      courierLabel,
      recipientLine: `KEPADA: ${recipientDisplay} - ${recipientPhone}`,
      addressLine: `ALAMAT: ${fullAddress}`,
      items: receiptItems,
      totalQtyLabel,
      senderLine: 'Pengirim: Seragam Grosir Ulujami (0877-9494-5670)',
      noteLine: 'Barang yang sudah dibeli tidak bisa dikembalikan lagi.',
    };

    const safeReceiptJson = JSON.stringify(receiptData)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');

    const resiHtml = `
      <!DOCTYPE html>
      <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <title>Resi #${escapeHtml(shortOrderId)}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 24px;
              background: #f3f4f6;
              color: #111827;
              font-family: 'Courier New', Courier, monospace;
              font-size: 13px;
              line-height: 1.45;
            }
            .actions {
              width: 100%;
              max-width: 110mm;
              margin: 0 auto 12px;
              display: flex;
              flex-direction: column;
              gap: 8px;
              font-family: Arial, sans-serif;
              transition: max-width 0.15s ease;
            }
            .actions-row {
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              justify-content: space-between;
              gap: 6px 8px;
            }
            .export-row {
              display: flex;
              flex-wrap: wrap;
              align-items: stretch;
              gap: 6px;
            }
            .size-group {
              display: flex;
              align-items: center;
              gap: 6px;
              flex-wrap: wrap;
            }
            .size-btn {
              font-family: Arial, sans-serif;
              font-size: 11px;
              font-weight: 700;
              padding: 6px 10px;
              border-radius: 6px;
              border: 1px solid #cbd5e1;
              background: #ffffff;
              color: #334155;
              cursor: pointer;
              white-space: nowrap;
            }
            .size-btn.active {
              background: #3C50E0;
              border-color: #3C50E0;
              color: #ffffff;
            }
            .action-btns {
              display: flex;
              align-items: center;
              gap: 6px;
            }
            .btn {
              font-family: Arial, sans-serif;
              font-size: 12px;
              font-weight: 700;
              padding: 7px 14px;
              border-radius: 6px;
              border: 1px solid #111827;
              background: #111827;
              color: #ffffff;
              cursor: pointer;
              white-space: nowrap;
            }
            .btn:disabled {
              opacity: 0.6;
              cursor: wait;
            }
            .btn-outline {
              background: #ffffff;
              color: #111827;
            }
            .btn-soft {
              background: #ffffff;
              color: #0f172a;
              border-color: #cbd5e1;
            }
            .btn-primary {
              background: #3C50E0;
              border-color: #3C50E0;
              color: #ffffff;
            }
            .btn-export {
              flex: 1 1 auto;
              min-width: 0;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              gap: 5px;
              font-size: 11px;
              padding: 7px 10px;
            }
            .btn-icon {
              width: 13px;
              height: 13px;
              flex-shrink: 0;
              display: block;
            }
            .status-msg {
              display: none;
              font-size: 11px;
              line-height: 1.35;
              text-align: center;
              color: #334155;
              background: #ffffff;
              border: 1px solid #cbd5e1;
              border-radius: 6px;
              padding: 5px 8px;
            }
            .status-msg.visible {
              display: block;
            }
            .status-msg.success {
              color: #047857;
              border-color: #a7f3d0;
              background: #ecfdf5;
            }
            .status-msg.error {
              color: #b91c1c;
              border-color: #fecaca;
              background: #fef2f2;
            }
            .sheet {
              width: 110mm;
              max-width: 100%;
              margin: 0 auto;
              background: #ffffff;
              border: 1.5px solid #111827;
              overflow: hidden;
            }
            .section {
              padding: 10px 12px;
              border-bottom: 1.5px solid #111827;
            }
            .section-double {
              border-bottom: 4px double #111827;
            }
            .section-last {
              border-bottom: none;
            }
            .header-top {
              display: flex;
              justify-content: space-between;
              align-items: center;
              gap: 10px;
              margin-bottom: 8px;
              flex-wrap: wrap;
            }
            .brand-logo {
              height: 26px;
              width: auto;
              display: block;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .badge {
              border: 1.5px solid #111827;
              border-radius: 5px;
              padding: 3px 10px;
              font-size: 10px;
              font-weight: 700;
              letter-spacing: 0.05em;
              white-space: nowrap;
            }
            .header-meta {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              gap: 8px;
              font-size: 11px;
              flex-wrap: wrap;
            }
            .recipient-row {
              margin-bottom: 3px;
              word-break: break-word;
            }
            .recipient-row:last-child {
              margin-bottom: 0;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              table-layout: fixed;
            }
            th, td {
              padding: 7px 12px;
              text-align: left;
              vertical-align: top;
              word-break: break-word;
            }
            th {
              font-size: 10.5px;
              font-weight: 700;
              letter-spacing: 0.03em;
              border-bottom: 1.5px solid #111827;
            }
            .col-item {
              width: 68%;
              border-right: 1.5px solid #111827;
            }
            .col-qty {
              width: 32%;
            }
            tbody tr:first-child td {
              padding-top: 10px;
            }
            tbody tr:last-child td {
              padding-bottom: 10px;
            }
            tbody td {
              padding-top: 3px;
              padding-bottom: 3px;
            }
            tfoot td {
              border-top: 1.5px solid #111827;
              padding-top: 9px;
              padding-bottom: 9px;
              font-weight: 700;
            }
            .footer-text {
              font-size: 10.5px;
              text-align: left;
            }
            .footer-note {
              margin-top: 3px;
              text-align: left;
              font-weight: 700;
            }

            /* 110 mm (default thermal label) */
            .sheet.size-110 {
              width: 110mm;
              font-size: 11.5px;
            }

            /* 80 mm (thermal receipt) */
            .sheet.size-80 {
              width: 80mm;
              font-size: 9.5px;
              line-height: 1.38;
            }
            .sheet.size-80 .section {
              padding: 8px 9px;
            }
            .sheet.size-80 .brand-logo {
              height: 21px;
            }
            .sheet.size-80 .badge {
              padding: 2px 7px;
              font-size: 8.5px;
            }
            .sheet.size-80 .header-top {
              gap: 6px;
              margin-bottom: 6px;
            }
            .sheet.size-80 .header-meta {
              flex-direction: column;
              gap: 2px;
              font-size: 9.5px;
            }
            .sheet.size-80 th,
            .sheet.size-80 td {
              padding: 5px 8px;
            }
            .sheet.size-80 th {
              font-size: 9px;
            }
            .sheet.size-80 .col-item {
              width: 63%;
            }
            .sheet.size-80 .col-qty {
              width: 37%;
            }
            .sheet.size-80 .footer-text {
              font-size: 9px;
            }

            /* 58 mm (mini thermal receipt) */
            .sheet.size-58 {
              width: 58mm;
              font-size: 8px;
              line-height: 1.32;
            }
            .sheet.size-58 .section {
              padding: 6px 6px;
            }
            .sheet.size-58 .section-double {
              border-bottom-width: 3px;
            }
            .sheet.size-58 .brand-logo {
              height: 17px;
            }
            .sheet.size-58 .badge {
              padding: 2px 6px;
              font-size: 7.5px;
            }
            .sheet.size-58 .header-top {
              flex-direction: column;
              align-items: flex-start;
              gap: 4px;
              margin-bottom: 5px;
            }
            .sheet.size-58 .header-meta {
              flex-direction: column;
              gap: 1px;
              font-size: 8px;
            }
            .sheet.size-58 th,
            .sheet.size-58 td {
              padding: 4px 5px;
            }
            .sheet.size-58 th {
              font-size: 7.5px;
            }
            .sheet.size-58 .col-item {
              width: 60%;
            }
            .sheet.size-58 .col-qty {
              width: 40%;
            }
            .sheet.size-58 .footer-text {
              font-size: 7.5px;
            }

            @media print {
              .no-print { display: none !important; }
              body {
                padding: 0;
                background: #ffffff;
              }
              .sheet {
                margin: 0;
                max-width: 100%;
              }
              .sheet.size-110 {
                width: 110mm;
              }
              .sheet.size-80 {
                width: 80mm;
              }
              .sheet.size-58 {
                width: 58mm;
              }
            }
          </style>
          <style id="page-size-style">@page { size: 110mm auto; margin: 2mm; }</style>
        </head>
        <body>
          <div class="actions no-print" id="actions-bar">
            <div class="actions-row">
              <div class="size-group" role="group" aria-label="Pilih ukuran kertas">
                <button type="button" class="size-btn active" data-size="110">110 mm</button>
                <button type="button" class="size-btn" data-size="80">80 mm</button>
                <button type="button" class="size-btn" data-size="58">58 mm</button>
              </div>
              <div class="action-btns">
                <button type="button" class="btn btn-outline" onclick="window.close()">Tutup</button>
                <button type="button" class="btn" onclick="window.print()">Cetak Resi</button>
              </div>
            </div>
            <div class="export-row">
              <button type="button" class="btn btn-soft btn-export" id="save-png-btn" title="Simpan resi sebagai gambar PNG sesuai ukuran kertas">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                <span>Simpan PNG</span>
              </button>
              <button type="button" class="btn btn-soft btn-export" id="save-pdf-btn" title="Simpan resi sebagai PDF sesuai ukuran kertas">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="12" y1="18" x2="12" y2="12"/>
                  <polyline points="9 15 12 18 15 15"/>
                </svg>
                <span>Simpan PDF</span>
              </button>
              <button type="button" class="btn btn-primary btn-export" id="share-btn" title="Bagikan gambar resi sesuai ukuran kertas">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="18" cy="5" r="3"/>
                  <circle cx="6" cy="12" r="3"/>
                  <circle cx="18" cy="19" r="3"/>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                </svg>
                <span>Bagikan</span>
              </button>
            </div>
            <div class="status-msg" id="status-msg" role="status" aria-live="polite"></div>
          </div>

          <div class="sheet size-110" id="resi-sheet">
            <div class="section">
              <div class="header-top">
                <svg class="brand-logo" xmlns="http://www.w3.org/2000/svg" width="127" height="36" viewBox="0 0 127 36" fill="none" role="img" aria-label="Seragam">
                  <path d="M18 36C27.9411 36 36 27.9411 36 18C36 8.05887 27.9411 0 18 0C8.05887 0 0 8.05887 0 18C0 27.9411 8.05887 36 18 36Z" fill="#000000"/>
                  <path d="M20.9858 13.5653C20.9176 12.8778 20.625 12.3437 20.108 11.9631C19.5909 11.5824 18.8892 11.392 18.0028 11.392C17.4006 11.392 16.892 11.4773 16.4773 11.6477C16.0625 11.8125 15.7443 12.0426 15.5227 12.3381C15.3068 12.6335 15.1989 12.9688 15.1989 13.3438C15.1875 13.6562 15.2528 13.929 15.3949 14.1619C15.5426 14.3949 15.7443 14.5966 16 14.767C16.2557 14.9318 16.5511 15.0767 16.8864 15.2017C17.2216 15.321 17.5795 15.4233 17.9602 15.5085L19.5284 15.8835C20.2898 16.054 20.9886 16.2812 21.625 16.5653C22.2614 16.8494 22.8125 17.1989 23.2784 17.6136C23.7443 18.0284 24.1051 18.517 24.3608 19.0795C24.6222 19.642 24.7557 20.2869 24.7614 21.0142C24.7557 22.0824 24.483 23.0085 23.9432 23.7926C23.4091 24.571 22.6364 25.1761 21.625 25.608C20.6193 26.0341 19.4063 26.2472 17.9858 26.2472C16.5767 26.2472 15.3494 26.0312 14.304 25.5994C13.2642 25.1676 12.4517 24.5284 11.8665 23.6818C11.2869 22.8295 10.983 21.7756 10.9545 20.5199H14.5256C14.5653 21.1051 14.733 21.5937 15.0284 21.9858C15.3295 22.3722 15.7301 22.6648 16.2301 22.8636C16.7358 23.0568 17.3068 23.1534 17.9432 23.1534C18.5682 23.1534 19.1108 23.0625 19.571 22.8807C20.0369 22.6989 20.3977 22.446 20.6534 22.1222C20.9091 21.7983 21.0369 21.4261 21.0369 21.0057C21.0369 20.6136 20.9205 20.2841 20.6875 20.017C20.4602 19.75 20.125 19.5227 19.6818 19.3352C19.2443 19.1477 18.7074 18.9773 18.071 18.8239L16.1705 18.3466C14.6989 17.9886 13.5369 17.429 12.6847 16.6676C11.8324 15.9062 11.4091 14.8807 11.4148 13.5909C11.4091 12.5341 11.6903 11.6108 12.2585 10.821C12.8324 10.0312 13.6193 9.41477 14.6193 8.97159C15.6193 8.52841 16.7557 8.30682 18.0284 8.30682C19.3239 8.30682 20.4545 8.52841 21.4205 8.97159C22.392 9.41477 23.1477 10.0312 23.6875 10.821C24.2273 11.6108 24.5057 12.5256 24.5227 13.5653H20.9858Z" fill="#FFFFFF"/>
                  <path d="M46.4148 26.2557C45.0682 26.2557 43.9091 25.983 42.9375 25.4375C41.9716 24.8864 41.2273 24.108 40.7045 23.1023C40.1818 22.0909 39.9205 20.8949 39.9205 19.5142C39.9205 18.1676 40.1818 16.9858 40.7045 15.9688C41.2273 14.9517 41.9631 14.1591 42.9119 13.5909C43.8665 13.0227 44.9858 12.7386 46.2699 12.7386C47.1335 12.7386 47.9375 12.8778 48.6818 13.1562C49.4318 13.429 50.0852 13.8409 50.642 14.392C51.2045 14.9432 51.642 15.6364 51.9545 16.4716C52.267 17.3011 52.4233 18.2727 52.4233 19.3864V20.3835H41.3693V18.1335H49.0057C49.0057 17.6108 48.892 17.1477 48.6648 16.7443C48.4375 16.3409 48.1222 16.0256 47.7188 15.7983C47.321 15.5653 46.858 15.4489 46.3295 15.4489C45.7784 15.4489 45.2898 15.5767 44.8636 15.8324C44.4432 16.0824 44.1136 16.4205 43.875 16.8466C43.6364 17.267 43.5142 17.7358 43.5085 18.2528V20.392C43.5085 21.0398 43.6278 21.5994 43.8665 22.071C44.1108 22.5426 44.4545 22.9062 44.8977 23.1619C45.3409 23.4176 45.8665 23.5455 46.4744 23.5455C46.8778 23.5455 47.2472 23.4886 47.5824 23.375C47.9176 23.2614 48.2045 23.0909 48.4432 22.8636C48.6818 22.6364 48.8636 22.358 48.9886 22.0284L52.3466 22.25C52.1761 23.0568 51.8267 23.7614 51.2983 24.3636C50.7756 24.9602 50.0994 25.4261 49.2699 25.7614C48.446 26.0909 47.4943 26.2557 46.4148 26.2557ZM54.7926 26V12.9091H58.3125V15.1932H58.4489C58.6875 14.3807 59.0881 13.767 59.6506 13.3523C60.2131 12.9318 60.8608 12.7216 61.5938 12.7216C61.7756 12.7216 61.9716 12.733 62.1818 12.7557C62.392 12.7784 62.5767 12.8097 62.7358 12.8494V16.071C62.5653 16.0199 62.3295 15.9744 62.0284 15.9347C61.7273 15.8949 61.4517 15.875 61.2017 15.875C60.6676 15.875 60.1903 15.9915 59.7699 16.2244C59.3551 16.4517 59.0256 16.7699 58.7812 17.179C58.5426 17.5881 58.4233 18.0597 58.4233 18.5938V26H54.7926ZM67.9709 26.2472C67.1357 26.2472 66.3913 26.1023 65.7379 25.8125C65.0845 25.517 64.5675 25.0824 64.1868 24.5085C63.8118 23.929 63.6243 23.2074 63.6243 22.3438C63.6243 21.6165 63.7578 21.0057 64.0249 20.5114C64.2919 20.017 64.6555 19.6193 65.1158 19.3182C65.576 19.017 66.0987 18.7898 66.6839 18.6364C67.2749 18.483 67.8942 18.375 68.5419 18.3125C69.3033 18.233 69.9169 18.1591 70.3828 18.0909C70.8487 18.017 71.1868 17.9091 71.397 17.767C71.6072 17.625 71.7124 17.4148 71.7124 17.1364V17.0852C71.7124 16.5455 71.5419 16.1278 71.201 15.8324C70.8658 15.5369 70.3885 15.3892 69.7692 15.3892C69.1158 15.3892 68.5959 15.5341 68.2095 15.8239C67.8232 16.108 67.5675 16.4659 67.4425 16.8977L64.0845 16.625C64.255 15.8295 64.5902 15.142 65.0902 14.5625C65.5902 13.9773 66.2351 13.5284 67.0249 13.2159C67.8203 12.8977 68.7408 12.7386 69.7862 12.7386C70.5135 12.7386 71.2095 12.8239 71.8743 12.9943C72.5447 13.1648 73.1385 13.429 73.6555 13.7869C74.1783 14.1449 74.5902 14.6051 74.8913 15.1676C75.1925 15.7244 75.343 16.392 75.343 17.1705V26H71.8999V24.1847H71.7976C71.5874 24.5938 71.3061 24.9545 70.9538 25.267C70.6016 25.5739 70.1783 25.8153 69.6839 25.9915C69.1896 26.1619 68.6186 26.2472 67.9709 26.2472ZM69.0107 23.7415C69.5447 23.7415 70.0163 23.6364 70.4254 23.4261C70.8345 23.2102 71.1555 22.9205 71.3885 22.5568C71.6214 22.1932 71.7379 21.7812 71.7379 21.321V19.9318C71.6243 20.0057 71.468 20.0739 71.2692 20.1364C71.076 20.1932 70.8572 20.2472 70.6129 20.2983C70.3686 20.3437 70.1243 20.3864 69.88 20.4261C69.6357 20.4602 69.4141 20.4915 69.2152 20.5199C68.7891 20.5824 68.4169 20.6818 68.0987 20.8182C67.7805 20.9545 67.5334 21.1392 67.3572 21.3722C67.1811 21.5994 67.093 21.8835 67.093 22.2244C67.093 22.7188 67.272 23.0966 67.63 23.358C67.9936 23.6136 68.4538 23.7415 69.0107 23.7415ZM84.0575 31.1818C82.8814 31.1818 81.8729 31.0199 81.032 30.696C80.1967 30.3778 79.532 29.9432 79.0376 29.392C78.5433 28.8409 78.2223 28.2216 78.0746 27.5341L81.4325 27.0824C81.5348 27.3438 81.6967 27.5881 81.9183 27.8153C82.1399 28.0426 82.4325 28.2244 82.7962 28.3608C83.1655 28.5028 83.6143 28.5739 84.1428 28.5739C84.9325 28.5739 85.5831 28.3807 86.0945 27.9943C86.6115 27.6136 86.87 26.9744 86.87 26.0767V23.6818H86.7166C86.5575 24.0455 86.3189 24.3892 86.0007 24.7131C85.6825 25.0369 85.2734 25.3011 84.7734 25.5057C84.2734 25.7102 83.6768 25.8125 82.9837 25.8125C82.0007 25.8125 81.1058 25.5852 80.299 25.1307C79.4979 24.6705 78.8587 23.9687 78.3814 23.0256C77.9098 22.0767 77.674 20.8778 77.674 19.429C77.674 17.946 77.9155 16.7074 78.3984 15.7131C78.8814 14.7187 79.5234 13.9744 80.3246 13.4801C81.1314 12.9858 82.0149 12.7386 82.9751 12.7386C83.7081 12.7386 84.3217 12.8636 84.8161 13.1136C85.3104 13.358 85.7081 13.6648 86.0092 14.0341C86.3161 14.3977 86.5518 14.7557 86.7166 15.108H86.853V12.9091H90.4581V26.1278C90.4581 27.2415 90.1854 28.1733 89.6399 28.9233C89.0945 29.6733 88.3388 30.2358 87.3729 30.6108C86.4126 30.9915 85.3075 31.1818 84.0575 31.1818ZM84.1342 23.0852C84.7195 23.0852 85.2138 22.9403 85.6172 22.6506C86.0263 22.3551 86.3388 21.9347 86.5547 21.3892C86.7763 20.8381 86.8871 20.179 86.8871 19.4119C86.8871 18.6449 86.7791 17.9801 86.5632 17.4176C86.3473 16.8494 86.0348 16.4091 85.6257 16.0966C85.2166 15.7841 84.7195 15.6278 84.1342 15.6278C83.5376 15.6278 83.0348 15.7898 82.6257 16.1136C82.2166 16.4318 81.907 16.875 81.6967 17.4432C81.4865 18.0114 81.3814 18.6676 81.3814 19.4119C81.3814 20.1676 81.4865 20.821 81.6967 21.3722C81.9126 21.9176 82.2223 22.3409 82.6257 22.642C83.0348 22.9375 83.5376 23.0852 84.1342 23.0852ZM97.0803 26.2472C96.245 26.2472 95.5007 26.1023 94.8473 25.8125C94.1939 25.517 93.6768 25.0824 93.2962 24.5085C92.9212 23.929 92.7337 23.2074 92.7337 22.3438C92.7337 21.6165 92.8672 21.0057 93.1342 20.5114C93.4013 20.017 93.7649 19.6193 94.2251 19.3182C94.6854 19.017 95.2081 18.7898 95.7933 18.6364C96.3842 18.483 97.0036 18.375 97.6513 18.3125C98.4126 18.233 99.0263 18.1591 99.4922 18.0909C99.9581 18.017 100.296 17.9091 100.506 17.767C100.717 17.625 100.822 17.4148 100.822 17.1364V17.0852C100.822 16.5455 100.651 16.1278 100.31 15.8324C99.9751 15.5369 99.4979 15.3892 98.8786 15.3892C98.2251 15.3892 97.7053 15.5341 97.3189 15.8239C96.9325 16.108 96.6768 16.4659 96.5518 16.8977L93.1939 16.625C93.3643 15.8295 93.6996 15.142 94.1996 14.5625C94.6996 13.9773 95.3445 13.5284 96.1342 13.2159C96.9297 12.8977 97.8501 12.7386 98.8956 12.7386C99.6229 12.7386 100.319 12.8239 100.984 12.9943C101.654 13.1648 102.248 13.429 102.765 13.7869C103.288 14.1449 103.7 14.6051 104.001 15.1676C104.302 15.7244 104.452 16.392 104.452 17.1705V26H101.009V24.1847H100.907C100.697 24.5938 100.415 24.9545 100.063 25.267C99.7109 25.5739 99.2876 25.8153 98.7933 25.9915C98.299 26.1619 97.728 26.2472 97.0803 26.2472ZM98.12 23.7415C98.6541 23.7415 99.1257 23.6364 99.5348 23.4261C99.9439 23.2102 100.265 22.9205 100.498 22.5568C100.731 22.1932 100.847 21.7812 100.847 21.321V19.9318C100.734 20.0057 100.577 20.0739 100.379 20.1364C100.185 20.1932 99.9666 20.2472 99.7223 20.2983C99.478 20.3437 99.2337 20.3864 98.9893 20.4261C98.745 20.4602 98.5234 20.4915 98.3246 20.5199C97.8984 20.5824 97.5263 20.6818 97.2081 20.8182C96.8899 20.9545 96.6428 21.1392 96.4666 21.3722C96.2905 21.5994 96.2024 21.8835 96.2024 22.2244C96.2024 22.7188 96.3814 23.0966 96.7393 23.358C97.103 23.6136 97.5632 23.7415 98.12 23.7415ZM107.269 26V12.9091H110.729V15.2188H110.883C111.156 14.4517 111.61 13.8466 112.246 13.4034C112.883 12.9602 113.644 12.7386 114.531 12.7386C115.428 12.7386 116.192 12.9631 116.823 13.4119C117.454 13.8551 117.874 14.4574 118.085 15.2188H118.221C118.488 14.4688 118.971 13.8693 119.67 13.4205C120.374 12.9659 121.207 12.7386 122.167 12.7386C123.388 12.7386 124.38 13.1278 125.141 13.9062C125.908 14.679 126.292 15.7756 126.292 17.196V26H122.67V17.9119C122.67 17.1847 122.477 16.6392 122.09 16.2756C121.704 15.9119 121.221 15.7301 120.641 15.7301C119.982 15.7301 119.468 15.9403 119.099 16.3608C118.729 16.7756 118.545 17.3239 118.545 18.0057V26H115.025V17.8352C115.025 17.1932 114.84 16.6818 114.471 16.3011C114.107 15.9205 113.627 15.7301 113.031 15.7301C112.627 15.7301 112.263 15.8324 111.94 16.0369C111.621 16.2358 111.369 16.517 111.181 16.8807C110.994 17.2386 110.9 17.6591 110.9 18.142V26H107.269Z" fill="#000000"/>
                </svg>
                <div class="badge">${escapeHtml(statusBadge)}</div>
              </div>
              <div class="header-meta">
                <div>RESI: ${escapeHtml(resiNumber)}</div>
                <div>KURIR: ${escapeHtml(courierLabel)}</div>
              </div>
            </div>

            <div class="section section-double">
              <div class="recipient-row">KEPADA: ${escapeHtml(recipientDisplay)} - ${escapeHtml(recipientPhone)}</div>
              <div class="recipient-row">ALAMAT: ${escapeHtml(fullAddress)}</div>
            </div>

            <div class="section" style="padding: 0;">
              <table>
                <thead>
                  <tr>
                    <th class="col-item">DAFTAR ORDERAN GROSIR</th>
                    <th class="col-qty">QTY</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsRowsHtml}
                </tbody>
                <tfoot>
                  <tr>
                    <td class="col-item">TOTAL KESELURUHAN</td>
                    <td class="col-qty">${escapeHtml(totalQtyLabel)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div class="section section-last footer-text">
              <div>Pengirim: Seragam Grosir Ulujami (0877-9494-5670)</div>
              <div class="footer-note">Barang yang sudah dibeli tidak bisa dikembalikan lagi.</div>
            </div>
          </div>

          <script>
            (function() {
              var RECEIPT = ${safeReceiptJson};
              var VALID_SIZES = { '110': '2mm', '80': '2mm', '58': '1.5mm' };
              var SIZE_CONFIG = {
                '110': {
                  widthMm: 110,
                  marginMm: 2,
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  sectionPadY: 10,
                  sectionPadX: 12,
                  doubleBorder: 4,
                  doubleLine: 1.1,
                  logoH: 26,
                  stackHeader: false,
                  headerGap: 10,
                  headerMarginBottom: 8,
                  badgeFont: 10,
                  badgePadY: 3,
                  badgePadX: 10,
                  badgeRadius: 5,
                  badgeBorder: 1.5,
                  metaStack: false,
                  metaFont: 11,
                  metaGap: 8,
                  recipientGap: 3,
                  thFont: 10.5,
                  thPadY: 7,
                  thPadX: 12,
                  tdPadX: 12,
                  tdFirstTop: 10,
                  tdLastBottom: 10,
                  tdMidPadY: 3,
                  footPadY: 9,
                  colItemRatio: 0.68,
                  footerFont: 10.5,
                  footerNoteGap: 3,
                  outerBorder: 1.5
                },
                '80': {
                  widthMm: 80,
                  marginMm: 2,
                  fontSize: 9.5,
                  lineHeight: 1.38,
                  sectionPadY: 8,
                  sectionPadX: 9,
                  doubleBorder: 4,
                  doubleLine: 1.1,
                  logoH: 21,
                  stackHeader: false,
                  headerGap: 6,
                  headerMarginBottom: 6,
                  badgeFont: 8.5,
                  badgePadY: 2,
                  badgePadX: 7,
                  badgeRadius: 5,
                  badgeBorder: 1.5,
                  metaStack: true,
                  metaFont: 9.5,
                  metaGap: 2,
                  recipientGap: 3,
                  thFont: 9,
                  thPadY: 5,
                  thPadX: 8,
                  tdPadX: 8,
                  tdFirstTop: 5,
                  tdLastBottom: 5,
                  tdMidPadY: 5,
                  footPadY: 5,
                  colItemRatio: 0.63,
                  footerFont: 9,
                  footerNoteGap: 3,
                  outerBorder: 1.5
                },
                '58': {
                  widthMm: 58,
                  marginMm: 1.5,
                  fontSize: 8,
                  lineHeight: 1.32,
                  sectionPadY: 6,
                  sectionPadX: 6,
                  doubleBorder: 3,
                  doubleLine: 1,
                  logoH: 17,
                  stackHeader: true,
                  headerGap: 4,
                  headerMarginBottom: 5,
                  badgeFont: 7.5,
                  badgePadY: 2,
                  badgePadX: 6,
                  badgeRadius: 5,
                  badgeBorder: 1.5,
                  metaStack: true,
                  metaFont: 8,
                  metaGap: 1,
                  recipientGap: 3,
                  thFont: 7.5,
                  thPadY: 4,
                  thPadX: 5,
                  tdPadX: 5,
                  tdFirstTop: 4,
                  tdLastBottom: 4,
                  tdMidPadY: 4,
                  footPadY: 4,
                  colItemRatio: 0.60,
                  footerFont: 7.5,
                  footerNoteGap: 3,
                  outerBorder: 1.5
                }
              };

              var FONT_FAMILY = "'Courier New', Courier, monospace";
              var INK = '#111827';
              var MUTED = '#64748b';
              var CSS_PX_PER_MM = 96 / 25.4;
              var TARGET_DPI = 300;
              var MAX_CANVAS_PIXELS = 14000000;
              var PT_PER_MM = 72 / 25.4;

              var sheet = document.getElementById('resi-sheet');
              var actionsBar = document.getElementById('actions-bar');
              var pageStyle = document.getElementById('page-size-style');
              var buttons = document.querySelectorAll('.size-btn');
              var savePngBtn = document.getElementById('save-png-btn');
              var savePdfBtn = document.getElementById('save-pdf-btn');
              var shareBtn = document.getElementById('share-btn');
              var statusMsg = document.getElementById('status-msg');

              var currentSize = '110';
              var logoImgPromise = null;
              var cachedPngBySize = {};
              var exportBusy = false;
              var statusTimer = null;

              function setStatus(message, type) {
                if (!statusMsg) return;
                if (statusTimer) {
                  clearTimeout(statusTimer);
                  statusTimer = null;
                }
                if (!message) {
                  statusMsg.textContent = '';
                  statusMsg.className = 'status-msg';
                  return;
                }
                statusMsg.textContent = message;
                statusMsg.className = 'status-msg visible' + (type ? ' ' + type : '');
                statusTimer = setTimeout(function() {
                  statusMsg.textContent = '';
                  statusMsg.className = 'status-msg';
                }, 5000);
              }

              function setExportBusy(busy) {
                exportBusy = busy;
                if (savePngBtn) savePngBtn.disabled = busy;
                if (savePdfBtn) savePdfBtn.disabled = busy;
                if (shareBtn) shareBtn.disabled = busy;
              }

              function updateExportTitles(selected) {
                if (savePngBtn) {
                  savePngBtn.title = 'Simpan gambar resi ukuran ' + selected + ' mm (PNG)';
                }
                if (savePdfBtn) {
                  savePdfBtn.title = 'Simpan dokumen resi ukuran ' + selected + ' mm (PDF)';
                }
                if (shareBtn) {
                  shareBtn.title = 'Bagikan gambar resi ukuran ' + selected + ' mm';
                }
              }

              function loadLogoImage() {
                if (logoImgPromise) return logoImgPromise;
                logoImgPromise = new Promise(function(resolve) {
                  var svgEl = document.querySelector('#resi-sheet .brand-logo');
                  if (!svgEl || typeof XMLSerializer === 'undefined') {
                    resolve(null);
                    return;
                  }
                  try {
                    var serialized = new XMLSerializer().serializeToString(svgEl);
                    if (serialized.indexOf('xmlns=') === -1) {
                      serialized = serialized.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
                    }
                    var dataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serialized);
                    var img = new Image();
                    img.onload = function() { resolve(img); };
                    img.onerror = function() { resolve(null); };
                    img.src = dataUri;
                  } catch (e) {
                    resolve(null);
                  }
                });
                return logoImgPromise;
              }

              function makeFont(weight, pxSize) {
                return weight + ' ' + pxSize + 'px ' + FONT_FAMILY;
              }

              function wrapText(ctx, text, maxWidth) {
                var raw = String(text == null ? '' : text);
                var paragraphs = raw.split('\\n');
                var lines = [];
                var safeMax = Math.max(1, maxWidth);

                for (var p = 0; p < paragraphs.length; p++) {
                  var paragraph = paragraphs[p];
                  if (!paragraph) {
                    lines.push('');
                    continue;
                  }
                  var words = paragraph.split(/\\s+/);
                  var current = '';

                  for (var i = 0; i < words.length; i++) {
                    var word = words[i];
                    if (!word) continue;
                    var candidate = current ? current + ' ' + word : word;
                    if (ctx.measureText(candidate).width <= safeMax) {
                      current = candidate;
                      continue;
                    }
                    if (current) {
                      lines.push(current);
                      current = '';
                    }
                    if (ctx.measureText(word).width <= safeMax) {
                      current = word;
                    } else {
                      var chunk = '';
                      for (var c = 0; c < word.length; c++) {
                        var ch = word[c];
                        if (chunk && ctx.measureText(chunk + ch).width > safeMax) {
                          lines.push(chunk);
                          chunk = ch;
                        } else {
                          chunk += ch;
                        }
                      }
                      current = chunk;
                    }
                  }
                  lines.push(current);
                }

                return lines.length > 0 ? lines : [''];
              }

              function drawLines(ctx, lines, x, startY, lineHeightPx, align, boxWidth) {
                for (var i = 0; i < lines.length; i++) {
                  var line = lines[i];
                  var drawX = x;
                  if (align === 'center' && typeof boxWidth === 'number') {
                    drawX = x + boxWidth / 2;
                    ctx.textAlign = 'center';
                  } else {
                    ctx.textAlign = 'left';
                  }
                  ctx.fillText(line, drawX, startY + i * lineHeightPx);
                }
                ctx.textAlign = 'left';
              }

              function drawRoundedRect(ctx, x, y, w, h, r) {
                var radius = Math.min(r, w / 2, h / 2);
                ctx.beginPath();
                ctx.moveTo(x + radius, y);
                ctx.lineTo(x + w - radius, y);
                ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
                ctx.lineTo(x + w, y + h - radius);
                ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
                ctx.lineTo(x + radius, y + h);
                ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
                ctx.lineTo(x, y + radius);
                ctx.quadraticCurveTo(x, y, x + radius, y);
                ctx.closePath();
              }

              function layoutAndRender(ctx, cfg, scale, logoImg, dryRun) {
                var px = function(val) { return val * scale; };
                var sheetW = cfg.widthMm * CSS_PX_PER_MM * scale;
                var borderW = px(cfg.outerBorder);
                var innerLeft = borderW;
                var innerW = sheetW - borderW * 2;
                var secPadX = px(cfg.sectionPadX);
                var secPadY = px(cfg.sectionPadY);
                var contentLeft = innerLeft + secPadX;
                var contentW = innerW - secPadX * 2;

                var bodyFont = px(cfg.fontSize);
                var bodyLH = bodyFont * cfg.lineHeight;
                var metaFont = px(cfg.metaFont);
                var metaLH = metaFont * cfg.lineHeight;
                var badgeFont = px(cfg.badgeFont);
                var badgeLH = badgeFont * 1.2;
                var thFont = px(cfg.thFont);
                var thLH = thFont * cfg.lineHeight;
                var footerFont = px(cfg.footerFont);
                var footerLH = footerFont * cfg.lineHeight;

                ctx.textBaseline = 'top';

                var y = borderW;

                // 1. Header section
                y += secPadY;

                var logoH = px(cfg.logoH);
                var logoW = logoH * (127 / 36);
                ctx.font = makeFont('700', badgeFont);
                var badgeText = String(RECEIPT.statusBadge || '');
                var badgeTextW = ctx.measureText(badgeText).width;
                var badgePadX = px(cfg.badgePadX);
                var badgePadY = px(cfg.badgePadY);
                var badgeBorder = px(cfg.badgeBorder);
                var badgeW = badgeTextW + badgePadX * 2 + badgeBorder * 2;
                var badgeH = badgeLH + badgePadY * 2 + badgeBorder * 2;
                var headerGap = px(cfg.headerGap);

                var stackHeader = cfg.stackHeader || (logoW + headerGap + badgeW > contentW);
                var logoX = contentLeft;
                var logoY = y;
                var badgeX = contentLeft;
                var badgeY = y;
                var headerTopH = 0;

                if (stackHeader) {
                  badgeY = y + logoH + headerGap;
                  headerTopH = logoH + headerGap + badgeH;
                } else {
                  headerTopH = Math.max(logoH, badgeH);
                  logoY = y + (headerTopH - logoH) / 2;
                  badgeY = y + (headerTopH - badgeH) / 2;
                  badgeX = contentLeft + contentW - badgeW;
                }

                if (!dryRun) {
                  if (logoImg) {
                    ctx.drawImage(logoImg, logoX, logoY, logoW, logoH);
                  } else {
                    ctx.fillStyle = '#000000';
                    ctx.font = '700 ' + Math.round(logoH * 0.85) + 'px Arial, sans-serif';
                    ctx.fillText('Seragam', logoX, logoY + logoH * 0.08);
                  }
                  ctx.strokeStyle = INK;
                  ctx.lineWidth = badgeBorder;
                  drawRoundedRect(
                    ctx,
                    badgeX + badgeBorder / 2,
                    badgeY + badgeBorder / 2,
                    badgeW - badgeBorder,
                    badgeH - badgeBorder,
                    px(cfg.badgeRadius)
                  );
                  ctx.stroke();
                  ctx.fillStyle = INK;
                  ctx.font = makeFont('700', badgeFont);
                  ctx.textBaseline = 'middle';
                  ctx.textAlign = 'center';
                  ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + px(0.3));
                  ctx.textAlign = 'left';
                  ctx.textBaseline = 'top';
                }

                y += headerTopH + px(cfg.headerMarginBottom);

                // Header meta
                ctx.font = makeFont('400', metaFont);
                var resiText = 'RESI: ' + String(RECEIPT.resiNumber || '');
                var courierText = 'KURIR: ' + String(RECEIPT.courierLabel || '');
                var metaGap = px(cfg.metaGap);
                var resiW = ctx.measureText(resiText).width;
                var courierW = ctx.measureText(courierText).width;
                var stackMeta = cfg.metaStack || (resiW + metaGap + courierW > contentW);

                if (stackMeta) {
                  var resiLines = wrapText(ctx, resiText, contentW);
                  var courierLines = wrapText(ctx, courierText, contentW);
                  if (!dryRun) {
                    ctx.fillStyle = INK;
                    drawLines(ctx, resiLines, contentLeft, y, metaLH, 'left');
                  }
                  y += resiLines.length * metaLH + metaGap;
                  if (!dryRun) {
                    ctx.fillStyle = INK;
                    drawLines(ctx, courierLines, contentLeft, y, metaLH, 'left');
                  }
                  y += courierLines.length * metaLH;
                } else {
                  if (!dryRun) {
                    ctx.fillStyle = INK;
                    ctx.fillText(resiText, contentLeft, y);
                    ctx.fillText(courierText, contentLeft + contentW - courierW, y);
                  }
                  y += metaLH;
                }

                y += secPadY;
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  ctx.fillRect(innerLeft, y, innerW, borderW);
                }
                y += borderW;

                // 2. Recipient section (with double bottom border)
                y += secPadY;
                ctx.font = makeFont('400', bodyFont);
                var recLines = wrapText(ctx, RECEIPT.recipientLine, contentW);
                var addrLines = wrapText(ctx, RECEIPT.addressLine, contentW);
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  drawLines(ctx, recLines, contentLeft, y, bodyLH, 'left');
                }
                y += recLines.length * bodyLH + px(cfg.recipientGap);
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  drawLines(ctx, addrLines, contentLeft, y, bodyLH, 'left');
                }
                y += addrLines.length * bodyLH + secPadY;

                var doubleH = px(cfg.doubleBorder);
                var singleLineH = px(cfg.doubleLine);
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  ctx.fillRect(innerLeft, y, innerW, singleLineH);
                  ctx.fillRect(innerLeft, y + doubleH - singleLineH, innerW, singleLineH);
                }
                y += doubleH;

                // 3. Items table
                var colItemW = Math.round(innerW * cfg.colItemRatio);
                var colQtyX = innerLeft + colItemW;
                var colQtyW = innerW - colItemW;
                var colPadX = px(cfg.tdPadX);
                var thPadX = px(cfg.thPadX);
                var thPadY = px(cfg.thPadY);
                var tableStartY = y;

                // Header row
                ctx.font = makeFont('700', thFont);
                var thItemLines = wrapText(ctx, 'DAFTAR ORDERAN GROSIR', colItemW - borderW - thPadX * 2);
                var thQtyLines = wrapText(ctx, 'QTY', colQtyW - thPadX * 2);
                var thRowH = thPadY * 2 + Math.max(thItemLines.length, thQtyLines.length) * thLH;
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  drawLines(ctx, thItemLines, innerLeft + thPadX, y + thPadY, thLH, 'left');
                  drawLines(ctx, thQtyLines, colQtyX + thPadX, y + thPadY, thLH, 'left');
                  ctx.fillRect(innerLeft, y + thRowH, innerW, borderW);
                }
                y += thRowH + borderW;

                // Body rows
                var items = Array.isArray(RECEIPT.items) ? RECEIPT.items : [];
                ctx.font = makeFont('400', bodyFont);
                if (items.length === 0) {
                  var emptyText = 'Tidak ada rincian barang.';
                  var emptyLines = wrapText(ctx, emptyText, innerW - colPadX * 2);
                  var emptyH = px(cfg.tdFirstTop) + emptyLines.length * bodyLH + px(cfg.tdLastBottom);
                  if (!dryRun) {
                    ctx.fillStyle = MUTED;
                    drawLines(ctx, emptyLines, innerLeft + colPadX, y + px(cfg.tdFirstTop), bodyLH, 'center', innerW - colPadX * 2);
                  }
                  y += emptyH;
                } else {
                  for (var idx = 0; idx < items.length; idx++) {
                    var item = items[idx] || {};
                    var topPad = idx === 0 ? px(cfg.tdFirstTop) : px(cfg.tdMidPadY);
                    var botPad = idx === items.length - 1 ? px(cfg.tdLastBottom) : px(cfg.tdMidPadY);
                    var itemLabel = (idx + 1) + '. ' + String(item.displayName || '');
                    var qtyLabel = String(item.qtyLabel || '');
                    var itemLines = wrapText(ctx, itemLabel, colItemW - borderW - colPadX * 2);
                    var qtyLines = wrapText(ctx, qtyLabel, colQtyW - colPadX * 2);
                    var rowH = topPad + Math.max(itemLines.length, qtyLines.length) * bodyLH + botPad;
                    if (!dryRun) {
                      ctx.fillStyle = INK;
                      drawLines(ctx, itemLines, innerLeft + colPadX, y + topPad, bodyLH, 'left');
                      drawLines(ctx, qtyLines, colQtyX + colPadX, y + topPad, bodyLH, 'left');
                    }
                    y += rowH;
                  }
                }

                // Footer row separator
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  ctx.fillRect(innerLeft, y, innerW, borderW);
                }
                y += borderW;

                // Footer row (total)
                ctx.font = makeFont('700', bodyFont);
                var footPadY = px(cfg.footPadY);
                var totItemLines = wrapText(ctx, 'TOTAL KESELURUHAN', colItemW - borderW - colPadX * 2);
                var totQtyLines = wrapText(ctx, String(RECEIPT.totalQtyLabel || ''), colQtyW - colPadX * 2);
                var totRowH = footPadY * 2 + Math.max(totItemLines.length, totQtyLines.length) * bodyLH;
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  drawLines(ctx, totItemLines, innerLeft + colPadX, y + footPadY, bodyLH, 'left');
                  drawLines(ctx, totQtyLines, colQtyX + colPadX, y + footPadY, bodyLH, 'left');
                }
                y += totRowH;

                // Column divider line (only when items present)
                if (!dryRun && items.length > 0) {
                  ctx.fillStyle = INK;
                  ctx.fillRect(colQtyX - borderW, tableStartY, borderW, y - tableStartY);
                }

                // Bottom separator after table
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  ctx.fillRect(innerLeft, y, innerW, borderW);
                }
                y += borderW;

                // 4. Footer section
                y += secPadY;
                ctx.font = makeFont('400', footerFont);
                var senderLines = wrapText(ctx, RECEIPT.senderLine, contentW);
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  drawLines(ctx, senderLines, contentLeft, y, footerLH, 'left');
                }
                y += senderLines.length * footerLH + px(cfg.footerNoteGap);

                ctx.font = makeFont('700', footerFont);
                var noteLines = wrapText(ctx, RECEIPT.noteLine, contentW);
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  drawLines(ctx, noteLines, contentLeft, y, footerLH, 'left');
                }
                y += noteLines.length * footerLH + secPadY;

                // Bottom outer border
                var totalH = y + borderW;
                if (!dryRun) {
                  ctx.fillStyle = INK;
                  ctx.fillRect(0, 0, sheetW, borderW);
                  ctx.fillRect(0, totalH - borderW, sheetW, borderW);
                  ctx.fillRect(0, 0, borderW, totalH);
                  ctx.fillRect(sheetW - borderW, 0, borderW, totalH);
                }

                return totalH;
              }

              // PNG CRC32 & pHYs chunk injection so physical DPI matches selected mm exactly
              var CRC_TABLE = (function() {
                var table = new Uint32Array(256);
                for (var n = 0; n < 256; n++) {
                  var c = n;
                  for (var k = 0; k < 8; k++) {
                    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
                  }
                  table[n] = c >>> 0;
                }
                return table;
              })();

              function crc32(bytes) {
                var crc = 0xFFFFFFFF;
                for (var i = 0; i < bytes.length; i++) {
                  crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
                }
                return (crc ^ 0xFFFFFFFF) >>> 0;
              }

              function writeUint32BE(buf, offset, val) {
                buf[offset] = (val >>> 24) & 0xFF;
                buf[offset + 1] = (val >>> 16) & 0xFF;
                buf[offset + 2] = (val >>> 8) & 0xFF;
                buf[offset + 3] = val & 0xFF;
              }

              function injectPngDpi(pngBlob, dpi) {
                if (!pngBlob || typeof pngBlob.arrayBuffer !== 'function') {
                  return Promise.resolve(pngBlob);
                }
                return pngBlob.arrayBuffer().then(function(buffer) {
                  var src = new Uint8Array(buffer);
                  if (
                    src.length < 33 ||
                    src[0] !== 0x89 || src[1] !== 0x50 || src[2] !== 0x4E || src[3] !== 0x47 ||
                    src[12] !== 0x49 || src[13] !== 0x48 || src[14] !== 0x44 || src[15] !== 0x52
                  ) {
                    return pngBlob;
                  }
                  var ppm = Math.max(1, Math.round(dpi / 0.0254));
                  var typeAndData = new Uint8Array(13);
                  typeAndData[0] = 0x70; // p
                  typeAndData[1] = 0x48; // H
                  typeAndData[2] = 0x59; // Y
                  typeAndData[3] = 0x73; // s
                  writeUint32BE(typeAndData, 4, ppm);
                  writeUint32BE(typeAndData, 8, ppm);
                  typeAndData[12] = 1; // meter

                  var chunk = new Uint8Array(21);
                  writeUint32BE(chunk, 0, 9);
                  chunk.set(typeAndData, 4);
                  writeUint32BE(chunk, 17, crc32(typeAndData));

                  var out = new Uint8Array(src.length + chunk.length);
                  out.set(src.subarray(0, 33), 0);
                  out.set(chunk, 33);
                  out.set(src.subarray(33), 54);
                  return new Blob([out], { type: 'image/png' });
                }).catch(function() {
                  return pngBlob;
                });
              }

              function asciiBytes(str) {
                var arr = new Uint8Array(str.length);
                for (var i = 0; i < str.length; i++) {
                  arr[i] = str.charCodeAt(i) & 0x7F;
                }
                return arr;
              }

              function buildPdfFromJpeg(jpegBytes, imgW, imgH, widthMm, marginMm) {
                var drawWidthMm = Math.max(1, widthMm - marginMm * 2);
                var drawHeightMm = drawWidthMm * (imgH / imgW);
                var pageHeightMm = drawHeightMm + marginMm * 2;

                var pageWPt = (widthMm * PT_PER_MM).toFixed(2);
                var pageHPt = (pageHeightMm * PT_PER_MM).toFixed(2);
                var drawWPt = (drawWidthMm * PT_PER_MM).toFixed(2);
                var drawHPt = (drawHeightMm * PT_PER_MM).toFixed(2);
                var marginPt = (marginMm * PT_PER_MM).toFixed(2);

                var parts = [];
                var offset = 0;
                var objOffsets = [0];

                function pushBytes(bytes) {
                  parts.push(bytes);
                  offset += bytes.length;
                }

                function pushAscii(str) {
                  pushBytes(asciiBytes(str));
                }

                // Header with binary marker
                pushAscii('%PDF-1.4\\n');
                pushBytes(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

                // 1: Catalog
                objOffsets[1] = offset;
                pushAscii('1 0 obj\\n<< /Type /Catalog /Pages 2 0 R >>\\nendobj\\n');

                // 2: Pages
                objOffsets[2] = offset;
                pushAscii('2 0 obj\\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\\nendobj\\n');

                // 3: Page
                objOffsets[3] = offset;
                pushAscii(
                  '3 0 obj\\n' +
                  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageWPt + ' ' + pageHPt + '] ' +
                  '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\\n' +
                  'endobj\\n'
                );

                // 4: Image XObject (JPEG)
                objOffsets[4] = offset;
                pushAscii(
                  '4 0 obj\\n' +
                  '<< /Type /XObject /Subtype /Image /Width ' + imgW + ' /Height ' + imgH +
                  ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytes.length + ' >>\\n' +
                  'stream\\n'
                );
                pushBytes(jpegBytes);
                pushAscii('\\nendstream\\nendobj\\n');

                // 5: Content stream
                var contentStr = 'q\\n' + drawWPt + ' 0 0 ' + drawHPt + ' ' + marginPt + ' ' + marginPt + ' cm\\n/Im0 Do\\nQ\\n';
                objOffsets[5] = offset;
                pushAscii(
                  '5 0 obj\\n<< /Length ' + contentStr.length + ' >>\\nstream\\n' +
                  contentStr +
                  'endstream\\nendobj\\n'
                );

                // Cross-reference table (exact 20 bytes per entry)
                var xrefOffset = offset;
                var xref = 'xref\\n0 6\\n0000000000 65535 f \\n';
                for (var i = 1; i <= 5; i++) {
                  xref += String(objOffsets[i]).padStart(10, '0') + ' 00000 n \\n';
                }
                pushAscii(xref);

                pushAscii(
                  'trailer\\n<< /Size 6 /Root 1 0 R >>\\nstartxref\\n' +
                  xrefOffset + '\\n%%EOF\\n'
                );

                return new Blob(parts, { type: 'application/pdf' });
              }

              function renderReceiptCanvas(sizeKey) {
                var selected = SIZE_CONFIG[sizeKey] ? sizeKey : '110';
                var cfg = SIZE_CONFIG[selected];
                return loadLogoImage().then(function(logoImg) {
                  var measureCanvas = document.createElement('canvas');
                  var measureCtx = measureCanvas.getContext('2d');
                  if (!measureCtx) throw new Error('Canvas tidak tersedia');

                  var baseScale = TARGET_DPI / 96;
                  var estW = cfg.widthMm * CSS_PX_PER_MM * baseScale;
                  var estH = layoutAndRender(measureCtx, cfg, baseScale, logoImg, true);
                  var scale = baseScale;
                  if (estW * estH > MAX_CANVAS_PIXELS) {
                    scale = baseScale * Math.sqrt(MAX_CANVAS_PIXELS / (estW * estH));
                    estH = layoutAndRender(measureCtx, cfg, scale, logoImg, true);
                  }

                  var canvasW = Math.max(1, Math.round(cfg.widthMm * CSS_PX_PER_MM * scale));
                  var canvasH = Math.max(1, Math.ceil(estH));
                  var exactScale = canvasW / (cfg.widthMm * CSS_PX_PER_MM);
                  var effectiveDpi = exactScale * 96;

                  var canvas = document.createElement('canvas');
                  canvas.width = canvasW;
                  canvas.height = canvasH;
                  var ctx = canvas.getContext('2d');
                  if (!ctx) throw new Error('Canvas tidak tersedia');

                  ctx.fillStyle = '#ffffff';
                  ctx.fillRect(0, 0, canvasW, canvasH);
                  layoutAndRender(ctx, cfg, exactScale, logoImg, false);

                  return {
                    canvas: canvas,
                    dpi: effectiveDpi,
                    widthMm: cfg.widthMm,
                    marginMm: cfg.marginMm
                  };
                });
              }

              function canvasToBlobPromise(canvas, type, quality) {
                return new Promise(function(resolve, reject) {
                  canvas.toBlob(function(blob) {
                    if (blob) resolve(blob);
                    else reject(new Error('Gagal membuat file gambar'));
                  }, type, quality);
                });
              }

              function getPngBlobForSize(sizeKey) {
                var selected = SIZE_CONFIG[sizeKey] ? sizeKey : '110';
                if (cachedPngBySize[selected]) {
                  return Promise.resolve(cachedPngBySize[selected]);
                }
                return renderReceiptCanvas(selected).then(function(result) {
                  return canvasToBlobPromise(result.canvas, 'image/png').then(function(rawBlob) {
                    return injectPngDpi(rawBlob, result.dpi).then(function(finalBlob) {
                      cachedPngBySize[selected] = finalBlob;
                      return finalBlob;
                    });
                  });
                });
              }

              function warmPngCache(sizeKey) {
                var selected = SIZE_CONFIG[sizeKey] ? sizeKey : '110';
                if (cachedPngBySize[selected]) return;
                getPngBlobForSize(selected).catch(function() {});
              }

              function getFileName(sizeKey, ext) {
                return 'resi-' + RECEIPT.fileRef + '-' + sizeKey + 'mm.' + ext;
              }

              function triggerDownload(blob, filename) {
                var url = URL.createObjectURL(blob);
                var link = document.createElement('a');
                link.href = url;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
              }

              function buildShareText(sizeKey) {
                var lines = [
                  'RESI: ' + RECEIPT.resiNumber + ' (' + sizeKey + ' mm)',
                  'KURIR: ' + RECEIPT.courierLabel,
                  RECEIPT.recipientLine,
                  RECEIPT.addressLine,
                  'TOTAL: ' + RECEIPT.totalQtyLabel
                ];
                return lines.join('\\n');
              }

              function copyTextFallback(text) {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                  return navigator.clipboard.writeText(text).then(function() { return true; }).catch(function() { return false; });
                }
                return Promise.resolve(false);
              }

              function handleSavePng() {
                if (exportBusy) return;
                var sizeKey = currentSize;
                var filename = getFileName(sizeKey, 'png');
                setExportBusy(true);
                setStatus('Menyiapkan PNG ' + sizeKey + ' mm...', '');
                getPngBlobForSize(sizeKey).then(function(blob) {
                  triggerDownload(blob, filename);
                  setStatus('Tersimpan: ' + filename + ' (' + sizeKey + ' mm)', 'success');
                }).catch(function() {
                  setStatus('Gagal menyimpan gambar resi.', 'error');
                }).finally(function() {
                  setExportBusy(false);
                });
              }

              function handleSavePdf() {
                if (exportBusy) return;
                var sizeKey = currentSize;
                var filename = getFileName(sizeKey, 'pdf');
                setExportBusy(true);
                setStatus('Menyiapkan PDF ' + sizeKey + ' mm...', '');
                renderReceiptCanvas(sizeKey).then(function(result) {
                  return canvasToBlobPromise(result.canvas, 'image/jpeg', 0.95).then(function(jpegBlob) {
                    return jpegBlob.arrayBuffer().then(function(buf) {
                      var pdfBlob = buildPdfFromJpeg(
                        new Uint8Array(buf),
                        result.canvas.width,
                        result.canvas.height,
                        result.widthMm,
                        result.marginMm
                      );
                      triggerDownload(pdfBlob, filename);
                      setStatus('Tersimpan: ' + filename + ' (' + sizeKey + ' mm)', 'success');
                    });
                  });
                }).catch(function() {
                  setStatus('Gagal menyimpan PDF resi.', 'error');
                }).finally(function() {
                  setExportBusy(false);
                });
              }

              function fallbackSharePng(blob, filename, sizeKey) {
                var shareText = buildShareText(sizeKey);
                if (navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof window.ClipboardItem === 'function') {
                  try {
                    var item = new window.ClipboardItem({ 'image/png': blob });
                    return navigator.clipboard.write([item]).then(function() {
                      setStatus('Gambar resi ' + sizeKey + ' mm disalin! Tempel (Ctrl+V) di WhatsApp/aplikasi lain.', 'success');
                    }).catch(function() {
                      triggerDownload(blob, filename);
                      copyTextFallback(shareText);
                      setStatus('Berbagi langsung tidak didukung. PNG ' + sizeKey + ' mm diunduh otomatis.', 'success');
                    });
                  } catch (e) {
                    // Fall through to download fallback
                  }
                }
                triggerDownload(blob, filename);
                return copyTextFallback(shareText).then(function() {
                  setStatus('Berbagi langsung tidak didukung. PNG ' + sizeKey + ' mm diunduh otomatis.', 'success');
                });
              }

              function handleShare() {
                if (exportBusy) return;
                var sizeKey = currentSize;
                var filename = getFileName(sizeKey, 'png');
                var title = 'Resi ' + RECEIPT.resiNumber + ' (' + sizeKey + ' mm)';
                var text = buildShareText(sizeKey);

                // Use cached blob synchronously inside user gesture when available
                var cachedBlob = cachedPngBySize[sizeKey];
                if (cachedBlob && typeof navigator.share === 'function' && typeof File === 'function') {
                  var readyFile = new File([cachedBlob], filename, { type: 'image/png' });
                  var canShareReady = typeof navigator.canShare === 'function' && navigator.canShare({ files: [readyFile] });
                  if (canShareReady) {
                    setExportBusy(true);
                    navigator.share({ files: [readyFile], title: title, text: text }).then(function() {
                      setStatus('Resi ' + sizeKey + ' mm berhasil dibagikan.', 'success');
                    }).catch(function(err) {
                      if (err && err.name === 'AbortError') return;
                      return fallbackSharePng(cachedBlob, filename, sizeKey);
                    }).finally(function() {
                      setExportBusy(false);
                    });
                    return;
                  }
                }

                setExportBusy(true);
                setStatus('Menyiapkan resi ' + sizeKey + ' mm untuk dibagikan...', '');
                getPngBlobForSize(sizeKey).then(function(blob) {
                  if (typeof navigator.share === 'function' && typeof File === 'function') {
                    var file = new File([blob], filename, { type: 'image/png' });
                    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
                      return navigator.share({ files: [file], title: title, text: text }).then(function() {
                        setStatus('Resi ' + sizeKey + ' mm berhasil dibagikan.', 'success');
                      }).catch(function(err) {
                        if (err && err.name === 'AbortError') {
                          setStatus('', '');
                          return;
                        }
                        return fallbackSharePng(blob, filename, sizeKey);
                      });
                    }
                  }
                  return fallbackSharePng(blob, filename, sizeKey);
                }).catch(function() {
                  setStatus('Gagal menyiapkan resi untuk dibagikan.', 'error');
                }).finally(function() {
                  setExportBusy(false);
                });
              }

              function applySize(size) {
                var selected = VALID_SIZES[size] ? size : '110';
                var margin = VALID_SIZES[selected];
                currentSize = selected;
                if (sheet) {
                  sheet.className = 'sheet size-' + selected;
                }
                if (actionsBar) {
                  actionsBar.style.maxWidth = selected === '110' ? '110mm' : '92mm';
                }
                if (pageStyle) {
                  pageStyle.textContent = '@page { size: ' + selected + 'mm auto; margin: ' + margin + '; }';
                }
                buttons.forEach(function(btn) {
                  btn.classList.toggle('active', btn.getAttribute('data-size') === selected);
                });
                updateExportTitles(selected);
                setStatus('', '');
                try {
                  localStorage.setItem('resi_paper_size_mm', selected);
                } catch (e) {}
                warmPngCache(selected);
              }

              buttons.forEach(function(btn) {
                btn.addEventListener('click', function() {
                  applySize(btn.getAttribute('data-size'));
                });
              });

              if (savePngBtn) savePngBtn.addEventListener('click', handleSavePng);
              if (savePdfBtn) savePdfBtn.addEventListener('click', handleSavePdf);
              if (shareBtn) shareBtn.addEventListener('click', handleShare);

              var initialSize = '110';
              try {
                var saved = localStorage.getItem('resi_paper_size_mm');
                if (saved && VALID_SIZES[saved]) initialSize = saved;
              } catch (e) {}
              applySize(initialSize);
            })();
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(resiHtml);
    printWindow.document.close();
  };

  const filteredOrders = orders.filter(o => 
    o.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.profiles?.company_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-10">
        <h2 className="text-2xl font-bold text-dark">Manajemen Pesanan</h2>
        <button
          onClick={() => fetchAllOrders()}
          className="w-full sm:w-auto bg-gray-1 text-dark border border-gray-3 py-3 px-6 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-3 transition-all shadow-sm"
        >
          Refresh Manual
        </button>
      </div>

      <div className="mb-6 relative">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-dark-4 opacity-50">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>
        <input
          type="text"
          placeholder="Cari pesanan (nama pelanggan, ID pesanan...)"
          className="w-full bg-white border border-gray-3 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium text-dark focus:border-blue focus:ring-4 focus:ring-blue/5 outline-none transition-all shadow-sm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery("")}
            className="absolute inset-y-0 right-0 pr-4 flex items-center text-dark-4 hover:text-dark transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        )}
      </div>

      {/* Mobile Card View */}
      <div className="grid grid-cols-1 gap-4 md:hidden">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((o) => {
            const totalPcs = o.items?.reduce((acc, curr) => acc + (curr.quantity || 0), 0) || 0;
            const isWholesale = totalPcs >= 20;
            const dpState = getBookingDpState(o);
            return (
              <div key={o.id} className="bg-white border border-gray-3 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
                <div className="flex justify-between items-center border-b border-gray-1 pb-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black text-dark-4 uppercase tracking-widest opacity-60">ID Pesanan</span>
                    <span className="font-bold text-blue text-sm">#{o.id.slice(-6).toUpperCase()}</span>
                  </div>
                  <span className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 py-1.5 px-4 rounded-full text-[10px] font-black uppercase tracking-widest text-white shadow-sm text-center ${
                    o.status === 'delivered' ? 'bg-green' :
                    o.status === 'shipping' ? 'bg-blue' :
                    o.status === 'processing' ? 'bg-orange' :
                    o.status === 'pending' ? 'bg-red' :
                    o.status === 'canceled' ? 'bg-dark-5' :
                    'bg-gray-4'
                  }`}>
                    {o.status === 'delivered' ? 'Selesai' : 
                     o.status === 'shipping' ? 'Dikirim' :
                     o.status === 'processing' ? 'Diproses' : 
                     o.status === 'pending' ? 'Belum Bayar' : 
                     o.status === 'canceled' ? 'Batal' : o.status}
                  </span>
                </div>
                {o.status === 'canceled' && o.cancellation_note && (
                  <p className="text-[12px] font-bold text-red mt-0.5 leading-tight uppercase tracking-widest">{o.cancellation_note}</p>
                )}
                {returnsByOrderId[o.id] && (
                  <div className="rounded-xl bg-red/5 border border-red/20 px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] font-black text-red uppercase leading-snug">
                        ⚠️ Komplain: {returnsByOrderId[o.id].reason}
                      </p>
                      {returnsByOrderId[o.id].proof_url && (
                        <a
                          href={normalizeImageSrc(returnsByOrderId[o.id].proof_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-blue font-bold underline whitespace-nowrap shrink-0"
                        >
                          Lihat Foto Bukti
                        </a>
                      )}
                    </div>
                    {(returnsByOrderId[o.id].return_tracking_number ||
                      returnsByOrderId[o.id].return_receipt_url) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-red/10">
                        <span className="font-bold text-dark">
                          Resi Retur:{" "}
                          <span className="text-blue">
                            {returnsByOrderId[o.id].return_courier
                              ? `${returnsByOrderId[o.id].return_courier} · `
                              : ""}
                            {returnsByOrderId[o.id].return_tracking_number ||
                              "Foto Resi Terlampir"}
                          </span>
                        </span>
                        {returnsByOrderId[o.id].return_receipt_url && (
                          <a
                            href={normalizeImageSrc(returnsByOrderId[o.id].return_receipt_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-green font-bold underline whitespace-nowrap"
                          >
                            Foto Resi
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="text-[11px] font-bold text-dark-4 uppercase">Pelanggan</span>
                    <div className="text-right">
                      <div className="text-sm font-bold text-dark">{o.profiles?.full_name || "Unknown"}</div>
                      <div className="text-[10px] text-dark-4">{o.profiles?.company_name || "Personal"}</div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-dark-4 uppercase">Tipe & Unit</span>
                    <div className="flex flex-col items-end">
                      <div className="flex flex-wrap gap-1 mb-1 justify-end">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-black uppercase ${isWholesale ? 'bg-blue/10 text-blue' : 'bg-orange/10 text-orange'}`}>
                          {isWholesale ? 'Grosir' : 'Reguler'}
                        </span>
                        {o.shipping_method === 'free' && (
                          <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-black uppercase bg-green/10 text-green">
                            Ambil di Toko
                          </span>
                        )}
                        {o.shipping_method === 'dp_pending' && (
                          <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-black uppercase bg-orange/10 text-orange border border-orange/20">
                            Tentukan Saat Pelunasan
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-dark">
                        {totalPcs.toLocaleString("id-ID")} Unit {isWholesale && `(${(totalPcs/20).toLocaleString("id-ID")} Kodi)`}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-3 border-t border-gray-2 border-dashed">
                    <span className="text-[11px] font-bold text-dark-4 uppercase">Total Bayar</span>
                    <div className="flex flex-col items-end">
                      <div className="font-black text-dark text-xl">Rp{o.total_amount.toLocaleString()}</div>
                      {o.is_booking && (o.dp_amount || o.booking_period) && (
                        <div
                          className={`mt-1 rounded p-2 text-right border ${
                            dpState.isForfeited
                              ? "bg-red/5 border-red/20"
                              : "bg-blue/5 border-blue/20"
                          }`}
                        >
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <p
                              className={`text-[9px] font-black uppercase tracking-wider ${
                                dpState.isForfeited ? "text-red" : "text-blue"
                              }`}
                            >
                              {o.dp_option === 'lunas' ? 'Pre-Order Lunas' : 'Pre-Order DP'}
                            </p>
                            {dpState.isForfeited && (
                              <span className="px-1.5 py-0.5 rounded bg-red text-white text-[8px] font-black uppercase">
                                DP Hangus
                              </span>
                            )}
                            {dpState.isNearDue && dpState.daysLeft !== null && (
                              <span className="px-1.5 py-0.5 rounded bg-orange text-white text-[8px] font-black uppercase">
                                Sisa {dpState.daysLeft} hari
                              </span>
                            )}
                          </div>
                          {o.booking_period && (
                            <p className="text-[10px] font-semibold text-dark mt-0.5">
                              {o.booking_period}
                            </p>
                          )}
                          {dpState.isPartialDp && dpState.dueDateShort && (
                            <p
                              className={`text-[9px] font-semibold mt-0.5 ${
                                dpState.isForfeited
                                  ? "text-red"
                                  : dpState.isNearDue
                                  ? "text-orange"
                                  : "text-dark-4"
                              }`}
                            >
                              Jatuh Tempo: {dpState.dueDateShort}
                            </p>
                          )}
                          {o.dp_amount && (
                            <p
                              className={`text-[11px] font-bold mt-0.5 ${
                                dpState.isForfeited ? "text-red line-through" : "text-blue"
                              }`}
                            >
                              DP: Rp{o.dp_amount.toLocaleString()}
                            </p>
                          )}
                          {o.dp_amount && o.dp_option !== 'lunas' && (
                            <p className="text-[10px] text-dark-4 font-medium">
                              Sisa: Rp{(o.total_amount - o.dp_amount).toLocaleString()}
                            </p>
                          )}
                        </div>
                      )}
                      <div className="mt-1">
                        {o.payment_method === 'invoice' ? (
                          <span className="bg-blue text-white px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider">B2B INVOICE</span>
                        ) : o.payment_method === 'cash' ? (
                          <span className="bg-blue text-white px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider">BAYAR COD</span>
                        ) : (
                          <span className="bg-green text-white px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider">TRANSFER BANK</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-3">
                    <button 
                      onClick={() => handlePrintResi(o)}
                      className="flex-[2] flex items-center justify-center gap-1.5 py-1.5 bg-blue text-white rounded-lg font-black text-[9px] uppercase shadow-sm active:scale-95 transition-all"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                      Cetak Resi
                    </button>
                  
                  <button 
                    onClick={() => {
                      if (o.status === 'pending' || o.status === 'processing') {
                        if (o.status === 'processing' && dpState.isPartialDp && !dpState.settlementProofUrl) {
                          toast.error("Pelanggan belum melunasi sisa pembayaran DP.");
                          return;
                        }
                        const newStatus = o.status === 'pending' ? 'processing' : 'shipping';
                        updateStatus(o.id, newStatus);
                      }
                    }}
                    disabled={
                      o.status === 'shipping' ||
                      o.status === 'delivered' ||
                      o.status === 'canceled' ||
                      (o.status === 'processing' && dpState.isPartialDp && !dpState.settlementProofUrl)
                    }
                    title={
                      o.status === 'processing' && dpState.isPartialDp && !dpState.settlementProofUrl
                        ? "Pelanggan belum melunasi sisa pembayaran DP"
                        : undefined
                    }
                    className={`flex-1 py-1.5 rounded-lg transition-all font-black text-[9px] uppercase shadow-sm active:scale-95 border ${
                      o.status === 'pending' ? 'bg-white text-orange border-orange hover:bg-orange hover:text-white' :
                      o.status === 'processing'
                        ? dpState.isPartialDp && !dpState.settlementProofUrl
                          ? 'bg-gray-1 text-dark-4 border-gray-2 opacity-60 cursor-not-allowed'
                          : 'bg-white text-blue border-blue hover:bg-blue hover:text-white'
                        :
                      o.status === 'shipping' ? 'bg-green/10 text-green border-green/20 opacity-80 cursor-default' :
                      o.status === 'canceled' ? 'bg-red/10 text-red border-red/20' :
                      'bg-gray-1 text-dark-4 border-gray-2 opacity-60'
                    }`}
                  >
                    {o.status === 'pending'
                      ? 'Proses'
                      : o.status === 'processing'
                      ? dpState.isPartialDp && !dpState.settlementProofUrl
                        ? 'Belum Lunas'
                        : 'Kirim'
                      : o.status === 'shipping'
                      ? 'Dikirim'
                      : o.status === 'canceled'
                      ? 'Batal'
                      : 'Selesai'}
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-20 text-center bg-white rounded-xl border border-gray-3 shadow-sm">
            <div className="w-16 h-16 bg-gray-1 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#AAB4C8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
              </svg>
            </div>
            <p className="text-dark-4 font-bold">Tidak ada data pesanan.</p>
            <p className="text-xs text-dark-5 mt-1">Coba refresh halaman atau periksa login Anda.</p>
          </div>
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto bg-white rounded-xl border border-gray-3">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead>
            <tr className="bg-gray-1">
              <th className="py-5 px-6 font-black text-[10px] uppercase tracking-widest text-dark-4 border-b border-gray-3 w-[120px]">Pesanan</th>
              <th className="py-5 px-4 font-black text-[10px] uppercase tracking-widest text-dark-4 border-b border-gray-3 hidden md:table-cell">Pelanggan</th>
              <th className="py-5 px-4 font-black text-[10px] uppercase tracking-widest text-dark-4 border-b border-gray-3 hidden md:table-cell w-[140px]">Tipe & Unit</th>
              <th className="py-5 px-4 font-black text-[10px] uppercase tracking-widest text-dark-4 border-b border-gray-3 min-w-[180px]">Total & Bayar</th>
              <th className="py-5 px-4 font-black text-[10px] uppercase tracking-widest text-dark-4 border-b border-gray-3 min-w-[140px] whitespace-nowrap">Status</th>
              <th className="py-5 px-6 font-black text-[10px] uppercase tracking-widest text-dark-4 border-b border-gray-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.length > 0 ? (
              filteredOrders.map((o) => {
              const totalPcs = o.items?.reduce((acc, curr) => acc + (curr.quantity || 0), 0) || 0;
              const isWholesale = totalPcs >= 20;
              const dpState = getBookingDpState(o);
              const orderComplaint = returnsByOrderId[o.id];
              return (
                <React.Fragment key={o.id}>
                <tr className={`${orderComplaint ? "" : "border-b border-gray-2"} hover:bg-gray-1/30 transition-all group`}>
                  <td className="py-6 px-6 align-top">
                    <div className="flex flex-col">
                      <span className="font-bold text-blue text-xs mb-0.5">#{o.id.slice(-6).toUpperCase()}</span>
                      <span className="text-[12px] font-bold" style={{color: '#212121'}}>
                        {new Date(o.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  </td>
                  <td className="py-6 px-4 align-top hidden md:table-cell">
                    <div className="flex flex-col">
                      <span className="font-bold text-[12px]" style={{color: '#212121'}}>{o.profiles?.full_name || "Unknown"}</span>
                      <span className="text-[12px] font-black uppercase tracking-wider" style={{color: '#212121', opacity: 0.6}}>{o.profiles?.company_name || "Personal"}</span>
                      {o.profiles?.whatsapp && (
                        <a href={`https://wa.me/${o.profiles.whatsapp.replace(/\D/g, '')}`} target="_blank" className="text-[12px] font-bold text-blue hover:underline mt-0.5">
                          WA: {o.profiles.whatsapp}
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="py-6 px-4 align-top hidden md:table-cell">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap gap-1">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase ${isWholesale ? 'bg-blue/10 text-blue border border-blue/20' : 'bg-orange/10 text-orange border border-orange/20'}`}>
                          {isWholesale ? 'Grosir' : 'Reguler'}
                        </span>
                        {o.shipping_method === 'free' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase bg-green/5 text-green-600 border border-green-500/20">
                            Ambil di Toko
                          </span>
                        ) : o.shipping_method === 'dp_pending' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase bg-orange/10 text-orange border border-orange/20">
                            Tentukan Saat Pelunasan
                          </span>
                        ) : (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase border ${getCourierBadgeClasses(o.shipping_method || o.courier)}`}>
                            {o.shipping_method?.toUpperCase() || 'KIRIM'}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-dark">
                        {totalPcs.toLocaleString("id-ID")} Unit
                      </span>
                    </div>
                   </td>
                  <td className="py-6 px-4 align-top">
                    <div className="flex flex-col">
                      <span className="text-dark font-black text-sm">Rp{o.total_amount.toLocaleString()}</span>
                      {o.is_booking && (o.dp_amount || o.booking_period) && (
                        <div
                          className={`mt-1 rounded p-1.5 border ${
                            dpState.isForfeited
                              ? "bg-red/5 border-red/20"
                              : "bg-blue/5 border-blue/20"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <p
                              className={`text-[9px] font-black uppercase tracking-wider ${
                                dpState.isForfeited ? "text-red" : "text-blue"
                              }`}
                            >
                              {o.dp_option === 'lunas' ? 'Pre-Order Lunas' : 'Pre-Order DP'}
                            </p>
                            {dpState.isForfeited && (
                              <span className="px-1.5 py-0.5 rounded bg-red text-white text-[8px] font-black uppercase">
                                DP Hangus
                              </span>
                            )}
                            {dpState.isNearDue && dpState.daysLeft !== null && (
                              <span className="px-1.5 py-0.5 rounded bg-orange text-white text-[8px] font-black uppercase">
                                Sisa {dpState.daysLeft} hari
                              </span>
                            )}
                          </div>
                          {o.booking_period && (
                            <p className="text-[10px] font-semibold text-dark mt-0.5 leading-snug">
                              {o.booking_period}
                            </p>
                          )}
                          {dpState.isPartialDp && dpState.dueDateShort && (
                            <p
                              className={`text-[9px] font-semibold mt-0.5 ${
                                dpState.isForfeited
                                  ? "text-red"
                                  : dpState.isNearDue
                                  ? "text-orange"
                                  : "text-dark-4"
                              }`}
                            >
                              Jatuh Tempo: {dpState.dueDateShort}
                            </p>
                          )}
                          {o.dp_amount && (
                            <p
                              className={`text-[11px] font-bold mt-0.5 ${
                                dpState.isForfeited ? "text-red line-through" : "text-blue"
                              }`}
                            >
                              DP: Rp{o.dp_amount.toLocaleString()}
                            </p>
                          )}
                          {o.dp_amount && o.dp_option !== 'lunas' && (
                            <p className="text-[10px] text-dark-4 font-medium">Sisa: Rp{(o.total_amount - o.dp_amount).toLocaleString()}</p>
                          )}
                        </div>
                      )}
                      <div className="flex flex-col gap-1 mt-1">
                        <div className="flex items-center gap-1.5">
                          {o.payment_method === 'invoice' ? (
                            <span className="bg-blue text-white px-2 py-0.5 rounded text-[8px] font-black uppercase">B2B INVOICE</span>
                          ) : o.payment_method === 'cash' ? (
                            <span className="bg-blue text-white px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter">BAYAR COD</span>
                          ) : (
                            <span className="bg-green text-white px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter">TRANSFER BANK</span>
                          )}
                        </div>
                        {!o.payment_proof && (o.payment_method === 'bank' || o.payment_method === 'invoice') && (
                          <span className="text-[12px] font-black text-red uppercase leading-tight">
                            ⚠️ {o.payment_method === 'invoice' ? 'MOU' : 'BUKTI'} BELUM DIUNGGAH
                          </span>
                        )}
                        {o.payment_proof && (
                          <a href={normalizeImageSrc(o.payment_proof)} target="_blank" className="text-[12px] font-black text-green underline uppercase">
                            {o.payment_method === 'invoice' ? 'Lihat MOU' : 'Lihat Bukti'}
                          </a>
                        )}
                        {dpState.settlementProofUrl && (
                          <a
                            href={dpState.settlementProofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[12px] font-black text-blue underline uppercase"
                          >
                            Lihat Bukti Pelunasan
                          </a>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-6 px-4 align-top">
                    <div className="flex flex-col gap-1">
                      <span className={`inline-flex items-center justify-center w-fit whitespace-nowrap py-1.5 px-3.5 rounded-full text-[9px] font-black uppercase tracking-widest text-white shadow-sm text-center ${
                        o.status === 'delivered' ? 'bg-green' :
                        o.status === 'shipping' ? 'bg-blue' :
                        o.status === 'processing' ? 'bg-orange' :
                        o.status === 'pending' ? 'bg-red' :
                        o.status === 'canceled' ? 'bg-dark-5' :
                        'bg-gray-4'
                      }`}>
                        {o.status === 'delivered' ? 'Selesai' : 
                         o.status === 'shipping' ? 'Dikirim' :
                         o.status === 'processing' ? 'Diproses' : 
                         o.status === 'pending' ? 'Belum Bayar' : 
                         o.status === 'canceled' ? 'Batal' : o.status}
                      </span>
                      {o.status === 'canceled' && o.cancellation_note && (
                        <p className="text-[12px] font-bold text-red mt-0.5 leading-tight uppercase tracking-widest">{o.cancellation_note}</p>
                      )}
                    </div>
                  </td>
                  <td className="py-6 px-6 align-top text-right">
                    <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handlePrintResi(o)}
                          className="p-2 bg-blue/5 text-blue rounded-lg hover:bg-blue hover:text-white transition-all border border-blue/10"
                          title="Cetak Resi"
                          aria-label="Cetak Resi"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        </button>
                      
                      <select
                        className="text-[9px] font-black uppercase border border-gray-3 p-1.5 rounded-lg outline-none bg-white focus:border-blue transition-colors cursor-pointer w-[110px]"
                        value={o.status}
                        onChange={(e) => {
                          const newStatus = e.target.value;
                          if (newStatus === 'shipping' && dpState.isPartialDp && !dpState.settlementProofUrl) {
                            toast.error("Pelanggan belum melunasi sisa pembayaran DP.");
                            return;
                          }
                          if (newStatus === 'canceled') {
                            setCancelingOrderId(o.id);
                            setIsCancelModalOpen(true);
                          } else {
                            updateStatus(o.id, newStatus);
                          }
                        }}
                      >
                        <option value="pending">Belum Bayar</option>
                        <option value="processing">Diproses</option>
                        <option
                          value="shipping"
                          disabled={dpState.isPartialDp && !dpState.settlementProofUrl}
                        >
                          Dikirim{dpState.isPartialDp && !dpState.settlementProofUrl ? " (Belum Lunas)" : ""}
                        </option>
                        <option value="canceled">Batal</option>
                      </select>
                      
                      <button 
                        onClick={async () => {
                          if (confirm('Hapus pesanan ini permanen?')) {
                            try {
                              const res = await fetch(`/api/admin/orders?id=${o.id}`, { method: 'DELETE' });
                              if (!res.ok) {
                                const errData = await res.json();
                                throw new Error(errData.error || "Gagal menghapus pesanan");
                              }
                              toast.success("Pesanan berhasil dihapus");
                              await fetchAllOrders(true);
                            } catch (e: any) {
                              toast.error(translateError(e.message));
                            }
                          }
                        }}
                        className="p-2 bg-red/5 text-red rounded-lg hover:bg-red hover:text-white transition-all border border-red/10"
                        title="Hapus"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
                {orderComplaint && (
                  <tr className="border-b border-gray-2 bg-red/[0.02]">
                    <td colSpan={6} className="px-6 pb-4 pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-red/5 border border-red/20 px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <span className="text-xs font-black text-red uppercase tracking-wide">
                            ⚠️ Komplain: {orderComplaint.reason}
                          </span>
                          {orderComplaint.detail && (
                            <span className="text-xs text-dark-4 truncate max-w-[420px]">
                              — {orderComplaint.detail}
                            </span>
                          )}
                          {orderComplaint.return_tracking_number && (
                            <span className="text-xs font-bold text-blue bg-white px-2.5 py-0.5 rounded-full border border-blue/20">
                              Resi Retur:{" "}
                              {orderComplaint.return_courier
                                ? `${orderComplaint.return_courier} · `
                                : ""}
                              {orderComplaint.return_tracking_number}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {orderComplaint.return_receipt_url && (
                            <a
                              href={normalizeImageSrc(orderComplaint.return_receipt_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-green font-bold hover:underline whitespace-nowrap"
                            >
                              Lihat Foto Resi →
                            </a>
                          )}
                          {orderComplaint.proof_url && (
                            <a
                              href={normalizeImageSrc(orderComplaint.proof_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue font-bold hover:underline whitespace-nowrap"
                            >
                              Lihat Foto Bukti →
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                </React.Fragment>
              );
            })
          ) : (
            <tr>
              <td colSpan={6} className="py-20 text-center">
                <div className="w-16 h-16 bg-gray-1 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#AAB4C8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                  </svg>
                </div>
                <p className="text-dark-4 font-bold text-base">Tidak ada data pesanan ditemukan.</p>
                <p className="text-sm text-dark-5 mt-1">Coba refresh halaman atau periksa status login Anda.</p>
              </td>
            </tr>
          )}
          </tbody>
        </table>
      </div>

      {/* Custom Cancellation Modal */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-[100000] overflow-y-auto overscroll-contain bg-dark/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 my-auto">
            <div className="p-6">
              <h3 className="text-xl font-bold text-dark mb-2">Alasan Pembatalan</h3>
              <p className="text-sm text-dark-4 mb-6">Mohon berikan alasan mengapa pesanan ini dibatalkan agar pelanggan dapat memahaminya.</p>
              
              <textarea
                className="w-full bg-gray-1 border border-gray-3 rounded-xl p-4 text-sm font-medium text-dark focus:border-red focus:ring-4 focus:ring-red/5 outline-none transition-all resize-none h-32"
                placeholder="Contoh: Stok barang habis atau lokasi pengiriman tidak terjangkau..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                autoFocus
              ></textarea>
            </div>
            
            <div className="flex border-t border-gray-2 bg-gray-1/50 p-4 gap-3">
              <button
                onClick={() => {
                  setIsCancelModalOpen(false);
                  setCancelingOrderId(null);
                  setCancelReason("");
                }}
                className="flex-1 py-3 px-6 rounded-xl font-bold text-sm text-dark-4 hover:bg-white transition-all border border-transparent hover:border-gray-3"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  if (cancelingOrderId && cancelReason.trim()) {
                    updateStatus(cancelingOrderId, 'canceled', cancelReason);
                    setIsCancelModalOpen(false);
                    setCancelingOrderId(null);
                    setCancelReason("");
                  } else {
                    toast.error("Mohon isi alasan pembatalan");
                  }
                }}
                className="flex-1 py-3 px-6 rounded-xl font-bold text-sm text-white bg-red hover:bg-red-dark transition-all shadow-lg shadow-red/20 active:scale-95"
              >
                Konfirmasi Batal
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrders;
