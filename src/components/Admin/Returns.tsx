"use client";
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { translateError } from "@/lib/error-translator";
import {
  CourierTrackingResult,
  getCourierTrackingUrl,
} from "@/lib/courier-tracking";
import { normalizeImageSrc } from "@/lib/image-url";

const STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  pending: { label: "Menunggu Tinjauan", badgeClass: "bg-orange text-white" },
  approved: { label: "Disetujui", badgeClass: "bg-blue text-white" },
  rejected: { label: "Ditolak", badgeClass: "bg-red text-white" },
  completed: { label: "Selesai", badgeClass: "bg-green text-white" },
};

const AdminReturns = () => {
  const [returnsList, setReturnsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [noteModalItem, setNoteModalItem] = useState<{
    item: any;
    targetStatus: "approved" | "rejected" | "completed";
  } | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [trackingResultsById, setTrackingResultsById] = useState<
    Record<string, CourierTrackingResult>
  >({});
  const [loadingTrackingId, setLoadingTrackingId] = useState<string | null>(
    null
  );

  const handleTrackReturn = async (item: any) => {
    if (!item?.return_tracking_number) return;
    setLoadingTrackingId(item.id);
    try {
      const res = await fetch(
        `/api/shipping/track?courier=${encodeURIComponent(
          item.return_courier || ""
        )}&awb=${encodeURIComponent(item.return_tracking_number)}`,
        { cache: "no-store" }
      );
      const data: CourierTrackingResult = await res.json();
      setTrackingResultsById((prev) => ({ ...prev, [item.id]: data }));
    } catch {
      toast.error("Gagal menghubungi API kurir");
    } finally {
      setLoadingTrackingId(null);
    }
  };

  const fetchReturns = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const response = await fetch("/api/admin/returns", { cache: "no-store" });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Gagal mengambil data komplain");
      }
      const data = await response.json();
      setReturnsList(data || []);
    } catch (err: any) {
      if (!isSilent) {
        toast.error(translateError(err.message));
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReturns();
    const interval = setInterval(() => fetchReturns(true), 15000);
    return () => clearInterval(interval);
  }, [fetchReturns]);

  const handleUpdateStatus = async (
    id: string,
    status: "pending" | "approved" | "rejected" | "completed",
    note?: string
  ) => {
    setSubmittingId(id);
    try {
      const response = await fetch("/api/admin/returns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, admin_note: note || null }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Gagal memperbarui status komplain");
      }

      toast.success("Status komplain diperbarui!");
      await fetchReturns(true);
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus data komplain ini?")) return;
    try {
      const response = await fetch(`/api/admin/returns?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Gagal menghapus komplain");
      }
      toast.success("Komplain berhasil dihapus");
      await fetchReturns(true);
    } catch (err: any) {
      toast.error(translateError(err.message));
    }
  };

  const filtered = returnsList.filter((item) => {
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "has_resi"
        ? item.status === "approved" &&
          Boolean(item.return_tracking_number || item.return_receipt_url)
        : item.status === statusFilter;
    if (!matchesStatus) return false;

    const q = searchQuery.toLowerCase();
    return (
      item.order_id?.toLowerCase().includes(q) ||
      item.customer_name?.toLowerCase().includes(q) ||
      item.reason?.toLowerCase().includes(q) ||
      item.detail?.toLowerCase().includes(q) ||
      item.return_tracking_number?.toLowerCase().includes(q)
    );
  });

  const needCheckCount = returnsList.filter(
    (item) =>
      item.status === "approved" &&
      Boolean(item.return_tracking_number || item.return_receipt_url)
  ).length;

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-dark">Komplain & Pengembalian Barang</h2>
          <p className="text-sm text-dark-4 mt-1">
            Daftar pengajuan pengembalian barang beserta foto bukti kamera dari pelanggan.
          </p>
        </div>
        <button
          onClick={() => fetchReturns()}
          className="w-full sm:w-auto bg-gray-1 text-dark border border-gray-3 py-3 px-6 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-3 transition-all shadow-sm"
        >
          Refresh
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[
          { value: "all", label: `Semua (${returnsList.length})` },
          {
            value: "pending",
            label: `Menunggu Tinjauan (${returnsList.filter((i) => i.status === "pending").length})`,
          },
          {
            value: "has_resi",
            label: `Cek Resi Retur (${needCheckCount})`,
          },
          {
            value: "approved",
            label: `Disetujui (${returnsList.filter((i) => i.status === "approved").length})`,
          },
          {
            value: "completed",
            label: `Selesai (${returnsList.filter((i) => i.status === "completed").length})`,
          },
          {
            value: "rejected",
            label: `Ditolak (${returnsList.filter((i) => i.status === "rejected").length})`,
          },
        ].map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
              statusFilter === tab.value
                ? "bg-blue text-white border-blue shadow-sm"
                : "bg-white text-dark-4 border-gray-3 hover:border-blue/40 hover:text-dark"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mb-6">
        <input
          type="text"
          placeholder="Cari komplain (ID pesanan, nomor resi, nama pelanggan, alasan...)"
          className="w-full bg-white border border-gray-3 rounded-xl py-3.5 px-4 text-sm font-medium text-dark focus:border-blue outline-none transition-all shadow-sm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="py-16 text-center text-dark-4">Memuat data komplain...</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center bg-gray-1 rounded-xl border border-dashed border-gray-4">
          <p className="text-dark-5 italic text-lg">
            Belum ada komplain pengembalian barang dari pelanggan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {filtered.map((item) => {
            const meta = STATUS_META[item.status] || STATUS_META.pending;
            const waDigits = (item.customer_phone || "").replace(/\D/g, "");
            return (
              <div
                key={item.id}
                className="bg-white border border-gray-3 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row gap-5"
              >
                {/* Evidence & Return Receipt Photos */}
                <div className="w-full md:w-[220px] flex-shrink-0 space-y-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-dark-4 mb-1.5">
                      Bukti Kondisi Barang
                    </p>
                    {item.proof_url ? (
                      <a
                        href={normalizeImageSrc(item.proof_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block group relative overflow-hidden rounded-xl border border-gray-2 bg-gray-1"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={normalizeImageSrc(item.proof_url)}
                          alt={`Bukti komplain #${item.order_id.slice(-6).toUpperCase()}`}
                          className="w-full h-[160px] object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-dark/80 text-white text-[10px] font-bold">
                          Lihat Foto Penuh
                        </span>
                      </a>
                    ) : (
                      <div className="w-full h-[160px] rounded-xl bg-gray-1 flex items-center justify-center text-xs text-dark-5">
                        Tidak ada foto
                      </div>
                    )}
                  </div>

                  {item.return_receipt_url && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-wider text-green mb-1.5">
                        Foto Resi / Struk Retur
                      </p>
                      <a
                        href={normalizeImageSrc(item.return_receipt_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block group relative overflow-hidden rounded-xl border border-green/30 bg-gray-1"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={normalizeImageSrc(item.return_receipt_url)}
                          alt={`Foto resi retur #${item.order_id.slice(-6).toUpperCase()}`}
                          className="w-full h-[140px] object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-green text-white text-[10px] font-bold">
                          Cek Foto Resi
                        </span>
                      </a>
                    </div>
                  )}
                </div>

                {/* Details & Actions */}
                <div className="flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-black text-blue text-sm">
                          Pesanan #{item.order_id.slice(-8).toUpperCase()}
                        </span>
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <span className="text-xs text-dark-5">
                        {new Date(item.created_at).toLocaleString("id-ID")}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                      <span className="font-bold text-dark">
                        Pelanggan: {item.customer_name || "Pelanggan"}
                      </span>
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits.startsWith("0") ? "62" + waDigits.slice(1) : waDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue font-bold hover:underline"
                        >
                          WA: {item.customer_phone}
                        </a>
                      )}
                      {item.order?.total_amount !== undefined && (
                        <span className="text-dark-4 font-semibold">
                          Total Pesanan: Rp{Number(item.order.total_amount).toLocaleString("id-ID")}
                        </span>
                      )}
                    </div>

                    <div className="rounded-xl bg-red/5 border border-red/20 p-3.5 space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-red">
                        Alasan: {item.reason}
                      </p>
                      {item.detail && (
                        <p className="text-sm text-dark-3 leading-relaxed">
                          {item.detail}
                        </p>
                      )}
                    </div>

                    {item.admin_note && (
                      <div className="rounded-xl bg-blue/5 border border-blue/20 p-3 text-xs text-blue font-semibold">
                        Catatan Admin: {item.admin_note}
                      </div>
                    )}

                    {(item.return_tracking_number || item.return_receipt_url) ? (
                      <div className="rounded-xl bg-green/5 border border-green/20 p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] font-black uppercase tracking-wider text-green">
                            Pengecekan Resi Pengembalian
                          </p>
                          {item.status === "approved" && (
                            <span className="px-2.5 py-0.5 rounded-full bg-green text-white text-[10px] font-black uppercase">
                              Siap Dicek Admin
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                          {item.return_courier && (
                            <span className="text-dark-4">
                              Kurir:{" "}
                              <strong className="text-dark">
                                {item.return_courier}
                              </strong>
                            </span>
                          )}
                          {item.return_tracking_number && (
                            <span className="text-dark-4">
                              No. Resi:{" "}
                              <strong className="text-blue">
                                {item.return_tracking_number}
                              </strong>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {item.return_tracking_number && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(
                                    item.return_tracking_number
                                  );
                                  toast.success("Nomor resi disalin!");
                                }}
                                className="px-2.5 py-1 rounded-md bg-white border border-gray-2 text-[11px] font-bold text-dark hover:bg-blue hover:text-white transition-colors"
                              >
                                Salin Resi
                              </button>
                              <button
                                type="button"
                                disabled={loadingTrackingId === item.id}
                                onClick={() => handleTrackReturn(item)}
                                className="px-2.5 py-1 rounded-md bg-blue text-[11px] font-bold text-white hover:bg-blue-dark transition-colors disabled:opacity-50"
                              >
                                {loadingTrackingId === item.id
                                  ? "Melacak..."
                                  : "Lacak Kurir"}
                              </button>
                              <a
                                href={getCourierTrackingUrl(
                                  item.return_courier,
                                  item.return_tracking_number
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-md bg-blue/10 text-[11px] font-bold text-blue hover:bg-blue hover:text-white transition-colors"
                              >
                                Web {item.return_courier || "Kurir"} →
                              </a>
                            </>
                          )}
                          {item.return_receipt_url && (
                            <a
                              href={normalizeImageSrc(item.return_receipt_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-md bg-white border border-green/30 text-[11px] font-bold text-green hover:bg-green hover:text-white transition-colors"
                            >
                              Lihat Foto Resi →
                            </a>
                          )}
                        </div>
                        {trackingResultsById[item.id] && (
                          <div className="mt-2 rounded-lg bg-white border border-gray-2 p-2.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-dark">
                                {trackingResultsById[item.id].liveAvailable
                                  ? `Status: ${trackingResultsById[item.id].status || "Tersedia"}`
                                  : "Hasil Cek API Kurir"}
                              </span>
                              <a
                                href={trackingResultsById[item.id].officialUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-bold text-blue hover:underline"
                              >
                                Buka Web Resmi →
                              </a>
                            </div>
                            {trackingResultsById[item.id].history.length > 0 ? (
                              <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                                {trackingResultsById[item.id].history.map(
                                  (h, idx) => (
                                    <div
                                      key={idx}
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
                                  )
                                )}
                              </div>
                            ) : (
                              trackingResultsById[item.id].message && (
                                <p className="text-[11px] text-dark-4 leading-snug">
                                  {trackingResultsById[item.id].message}
                                </p>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      item.status === "approved" && (
                        <div className="rounded-xl bg-gray-1 border border-gray-2 p-3 text-xs text-dark-4">
                          Menunggu Pengecekan: Pelanggan belum mengunggah nomor resi / foto bukti pengiriman retur.
                        </div>
                      )
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-2">
                    <button
                      type="button"
                      disabled={submittingId === item.id}
                      onClick={() => {
                        setAdminNote(item.admin_note || "");
                        setNoteModalItem({ item, targetStatus: "approved" });
                      }}
                      className="px-4 py-2 rounded-lg bg-blue text-white text-xs font-black uppercase hover:bg-blue-dark transition-all disabled:opacity-50"
                    >
                      Setujui Retur
                    </button>
                    <button
                      type="button"
                      disabled={submittingId === item.id}
                      onClick={() => {
                        setAdminNote(item.admin_note || "");
                        setNoteModalItem({ item, targetStatus: "completed" });
                      }}
                      className="px-4 py-2 rounded-lg bg-green text-white text-xs font-black uppercase hover:bg-green-dark transition-all disabled:opacity-50"
                    >
                      Tandai Selesai
                    </button>
                    <button
                      type="button"
                      disabled={submittingId === item.id}
                      onClick={() => {
                        setAdminNote(item.admin_note || "");
                        setNoteModalItem({ item, targetStatus: "rejected" });
                      }}
                      className="px-4 py-2 rounded-lg bg-red/10 text-red border border-red/20 text-xs font-black uppercase hover:bg-red hover:text-white transition-all disabled:opacity-50"
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="ml-auto px-3 py-2 rounded-lg bg-gray-1 text-dark-4 text-xs font-bold hover:bg-red/10 hover:text-red transition-all"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {noteModalItem && (
        <div className="fixed inset-0 z-[100000] overflow-y-auto overscroll-contain bg-dark/60 backdrop-blur-sm">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden my-auto">
            <div className="p-6 space-y-4">
              <h3 className="text-lg font-black text-dark">
                {noteModalItem.targetStatus === "approved"
                  ? "Setujui Pengembalian Barang"
                  : noteModalItem.targetStatus === "completed"
                  ? "Selesaikan Pengembalian Barang"
                  : "Tolak Pengembalian Barang"}
              </h3>
              <p className="text-xs text-dark-4">
                Tambahkan catatan untuk pelanggan (opsional untuk disetujui/selesai, disarankan diisi jika ditolak).
              </p>
              <textarea
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                rows={3}
                placeholder="Contoh: Silakan kirim kembali barang ke alamat toko, pengganti akan dikirim..."
                className="w-full rounded-xl bg-gray-1 border border-gray-3 p-3 text-sm outline-none focus:border-blue resize-none"
              />
            </div>
            <div className="flex border-t border-gray-2 bg-gray-1/50 p-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setNoteModalItem(null);
                  setAdminNote("");
                }}
                className="flex-1 py-2.5 rounded-xl font-bold text-sm text-dark-4 hover:bg-white border border-transparent hover:border-gray-3"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const current = noteModalItem;
                  setNoteModalItem(null);
                  await handleUpdateStatus(
                    current.item.id,
                    current.targetStatus,
                    adminNote.trim()
                  );
                  setAdminNote("");
                }}
                className="flex-1 py-2.5 rounded-xl font-black text-sm text-white bg-blue hover:bg-blue-dark transition-all"
              >
                Simpan Status
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReturns;
