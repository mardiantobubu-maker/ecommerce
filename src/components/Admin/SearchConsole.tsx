"use client";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";

const AdminSearchConsole = () => {
  const [loading, setLoading] = useState(true);
  const [submittingSitemap, setSubmittingSitemap] = useState(false);
  const [inspecting, setInspecting] = useState(false);

  const [configured, setConfigured] = useState(true);
  const [siteUrl, setSiteUrl] = useState("sc-domain:seragamgrosir.com");
  const [sitemaps, setSitemaps] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [inspectUrl, setInspectUrl] = useState("https://seragamgrosir.com/");
  const [inspectResult, setInspectResult] = useState<any>(null);

  const [merchantStatus, setMerchantStatus] = useState<any>(null);
  const [merchantLoading, setMerchantLoading] = useState(true);
  const [merchantSyncing, setMerchantSyncing] = useState(false);
  const [selectedDataSourceId, setSelectedDataSourceId] = useState("");
  const [storeCodeInput, setStoreCodeInput] = useState("");
  const [excludeLocalListings, setExcludeLocalListings] = useState(true);
  const [merchantSyncResult, setMerchantSyncResult] = useState<any>(null);

  const fetchMerchantStatus = async () => {
    setMerchantLoading(true);
    try {
      const res = await fetch("/api/admin/merchant-sync", { cache: "no-store" });
      const data = await res.json();
      setMerchantStatus(data);
      if (data?.selectedDataSourceId) {
        setSelectedDataSourceId(data.selectedDataSourceId);
      }
    } catch (err: any) {
      setMerchantStatus({ error: err.message || "Gagal memuat status Merchant API" });
    } finally {
      setMerchantLoading(false);
    }
  };

  const handleSyncMerchant = async () => {
    setMerchantSyncing(true);
    setMerchantSyncResult(null);
    const toastId = toast.loading("Mengirim semua produk ke Google Merchant API...");
    try {
      const res = await fetch("/api/admin/merchant-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(selectedDataSourceId ? { dataSourceId: selectedDataSourceId } : {}),
          ...(storeCodeInput.trim()
            ? { storeCode: storeCodeInput.trim(), excludeLocalListings: false }
            : { excludeLocalListings }),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal sinkronisasi Merchant API");
      setMerchantSyncResult(data);
      toast.success(
        `Berhasil mengirim ${data.synced}/${data.total} produk ke Merchant Center!`,
        { id: toastId }
      );
      fetchMerchantStatus();
    } catch (err: any) {
      toast.error(err.message || "Gagal sinkronisasi Merchant API", { id: toastId });
    } finally {
      setMerchantSyncing(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/search-console", { cache: "no-store" });
      const data = await res.json();
      setConfigured(data.configured !== false);
      if (data.siteUrl) setSiteUrl(data.siteUrl);
      if (data.sitemaps) setSitemaps(data.sitemaps);
      if (data.analytics) setAnalytics(data.analytics);
      if (data.error) setErrorMsg(data.error);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal memuat data Google Search Console.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchMerchantStatus();
  }, []);

  const handleSubmitSitemap = async () => {
    setSubmittingSitemap(true);
    const toastId = toast.loading("Mengirim sitemap ke Google Search Console...");
    try {
      const res = await fetch("/api/admin/search-console", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit-sitemap",
          sitemapUrl: "https://seragamgrosir.com/sitemap.xml",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim sitemap");
      if (data.sitemaps) setSitemaps(data.sitemaps);
      toast.success("Sitemap berhasil dikirim ke Google Search Console!", { id: toastId });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengirim sitemap", { id: toastId });
    } finally {
      setSubmittingSitemap(false);
    }
  };

  const handleInspectUrl = async (targetUrl?: string) => {
    const urlToCheck = (targetUrl || inspectUrl).trim();
    if (!urlToCheck) {
      toast.error("Masukkan URL yang ingin diperiksa");
      return;
    }
    setInspecting(true);
    setInspectResult(null);
    try {
      const res = await fetch("/api/admin/search-console", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "inspect-url",
          url: urlToCheck,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memeriksa URL");
      setInspectResult({ url: data.url, ...data.inspectionResult });
    } catch (err: any) {
      toast.error(err.message || "Gagal memeriksa URL");
    } finally {
      setInspecting(false);
    }
  };

  const formatDateTime = (val?: string) => {
    if (!val) return "-";
    try {
      return new Date(val).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return val;
    }
  };

  const formatShortPath = (urlStr?: string) => {
    if (!urlStr) return "-";
    try {
      const u = new URL(urlStr);
      return `${u.pathname}${u.search}` || "/";
    } catch {
      return urlStr;
    }
  };

  return (
    <div className="space-y-5 sm:space-y-8 pb-20 md:pb-0">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-dark">Google Search Console</h2>
          <p className="text-xs sm:text-sm text-dark-4 mt-1 break-all">
            Properti aktif: <span className="font-semibold text-dark">{siteUrl}</span>
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-gray-3 bg-gray-1 text-dark font-semibold text-xs uppercase tracking-wider hover:bg-gray-2 transition-all disabled:opacity-50"
          >
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={handleSubmitSitemap}
            disabled={submittingSitemap || !configured}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-blue text-white font-bold text-xs uppercase tracking-wider hover:bg-blue-dark transition-all shadow-sm disabled:opacity-50"
          >
            {submittingSitemap ? "Mengirim..." : "Submit Sitemap Utama"}
          </button>
        </div>
      </div>

      {!configured && (
        <div className="p-4 sm:p-5 rounded-xl border border-orange/30 bg-orange/5 text-sm text-dark space-y-2">
          <p className="font-bold text-orange">Kredensial Google Search Console belum aktif di server ini.</p>
          <p className="text-dark-4 text-xs sm:text-sm">
            Tambahkan environment variable berikut di <code className="bg-white px-1.5 py-0.5 rounded border border-gray-3">.env</code> atau Vercel Environment Variables:
          </p>
          <ul className="list-disc pl-5 text-xs text-dark-4 space-y-1 break-all">
            <li><code>GOOGLE_SERVICE_ACCOUNT_EMAIL</code></li>
            <li><code>GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY</code></li>
            <li><code>GOOGLE_SEARCH_CONSOLE_SITE_URL</code> (default: <code>sc-domain:seragamgrosir.com</code>)</li>
          </ul>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl border border-red/20 bg-red/5 text-xs sm:text-sm text-red break-words">
          {errorMsg}
        </div>
      )}

      {/* Sitemaps Section */}
      <div className="p-4 sm:p-6 rounded-xl border border-gray-3 bg-gray-1/50 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-base sm:text-lg text-dark">Status Sitemap</h3>
          <a
            href="https://seragamgrosir.com/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-blue hover:underline"
          >
            Buka sitemap.xml ↗
          </a>
        </div>

        {loading ? (
          <p className="text-sm text-dark-4">Memuat data sitemap...</p>
        ) : sitemaps.length > 0 ? (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
              {sitemaps.map((sm, idx) => {
                const webContent = sm.contents?.find((c: any) => c.type === "web") || sm.contents?.[0];
                const hasErrors = Number(sm.errors || 0) > 0;
                return (
                  <div key={idx} className="p-3.5 rounded-lg border border-gray-3 bg-white space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={sm.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-blue break-all leading-relaxed hover:underline"
                      >
                        {sm.path}
                      </a>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          hasErrors
                            ? "bg-red/10 text-red"
                            : sm.isPending
                              ? "bg-orange/10 text-orange"
                              : "bg-green/10 text-green"
                        }`}
                      >
                        {hasErrors ? "Error" : sm.isPending ? "Pending" : "Sukses"}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-gray-1/70 rounded-lg p-2.5">
                      <div>
                        <p className="text-[10px] uppercase text-dark-4 font-semibold">Ditemukan</p>
                        <p className="text-sm font-black text-dark mt-0.5">{webContent?.submitted ?? "-"}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-dark-4 font-semibold">Terindeks</p>
                        <p className="text-sm font-black text-green mt-0.5">{webContent?.indexed ?? "-"}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-dark-4 font-semibold">Error</p>
                        <p className="text-sm font-black text-red mt-0.5">{sm.errors ?? "0"}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-2 text-[11px] text-dark-4">
                      <div>
                        <span className="block text-[10px] uppercase opacity-75">Terakhir Dikirim</span>
                        <span className="font-medium text-dark">{formatDateTime(sm.lastSubmitted)}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase opacity-75">Dibaca Google</span>
                        <span className="font-medium text-dark">{formatDateTime(sm.lastDownloaded)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto bg-white rounded-lg border border-gray-3">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-gray-1 text-xs uppercase text-dark-4 border-b border-gray-3">
                  <tr>
                    <th className="p-3.5">URL Sitemap</th>
                    <th className="p-3.5">Terakhir Dikirim</th>
                    <th className="p-3.5">Terakhir Dibaca Google</th>
                    <th className="p-3.5 text-center">URL Ditemukan</th>
                    <th className="p-3.5 text-center">Terindeks</th>
                    <th className="p-3.5 text-center">Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-2">
                  {sitemaps.map((sm, idx) => {
                    const webContent = sm.contents?.find((c: any) => c.type === "web") || sm.contents?.[0];
                    return (
                      <tr key={idx} className="hover:bg-gray-1/40">
                        <td className="p-3.5 font-medium text-blue break-all">{sm.path}</td>
                        <td className="p-3.5 text-dark-4 whitespace-nowrap">{formatDateTime(sm.lastSubmitted)}</td>
                        <td className="p-3.5 text-dark-4 whitespace-nowrap">{formatDateTime(sm.lastDownloaded)}</td>
                        <td className="p-3.5 text-center font-bold text-dark">{webContent?.submitted ?? "-"}</td>
                        <td className="p-3.5 text-center font-bold text-green">{webContent?.indexed ?? "-"}</td>
                        <td className="p-3.5 text-center font-bold text-red">{sm.errors ?? "0"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-dark-4">Belum ada sitemap yang terdaftar. Klik tombol &quot;Submit Sitemap Utama&quot; di atas.</p>
        )}
      </div>

      {/* URL Inspection Section */}
      <div className="p-4 sm:p-6 rounded-xl border border-gray-3 bg-white space-y-4">
        <h3 className="font-bold text-base sm:text-lg text-dark">Inspeksi Status Indeks URL</h3>
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
          <input
            type="text"
            value={inspectUrl}
            onChange={(e) => setInspectUrl(e.target.value)}
            placeholder="https://seragamgrosir.com/blogs/..."
            className="w-full sm:flex-1 p-3 border border-gray-3 rounded-lg outline-none focus:border-blue text-xs sm:text-sm"
          />
          <button
            type="button"
            onClick={() => handleInspectUrl()}
            disabled={inspecting || !configured}
            className="w-full sm:w-auto px-6 py-3 rounded-lg bg-dark text-white font-bold text-xs uppercase tracking-wider hover:bg-blue transition-all disabled:opacity-50 shrink-0"
          >
            {inspecting ? "Memeriksa..." : "Periksa URL"}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { label: "Beranda", url: "https://seragamgrosir.com/" },
            { label: "Katalog Produk", url: "https://seragamgrosir.com/seragamsekolah" },
            { label: "Daftar Blog", url: "https://seragamgrosir.com/blogs/seragamsekolah" },
            { label: "Seragam SD", url: "https://seragamgrosir.com/seragam-sd" },
          ].map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                setInspectUrl(preset.url);
                handleInspectUrl(preset.url);
              }}
              className="px-3 py-1.5 rounded-full bg-gray-1 hover:bg-blue/10 hover:text-blue text-xs font-medium text-dark-4 transition-all"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {inspectResult?.indexStatusResult && (
          <div className="mt-4 p-3.5 sm:p-4 rounded-xl border border-gray-3 bg-gray-1/40 space-y-2.5 text-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-bold text-xs sm:text-sm text-dark break-all">{inspectResult.url}</span>
              <span
                className={`self-start sm:self-auto px-3 py-1 rounded-full text-[11px] font-bold ${
                  inspectResult.indexStatusResult.verdict === "PASS"
                    ? "bg-green/10 text-green"
                    : "bg-orange/10 text-orange"
                }`}
              >
                {inspectResult.indexStatusResult.coverageState || inspectResult.indexStatusResult.verdict}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-dark-4 pt-2 border-t border-gray-2">
              <div>Status Robots.txt: <strong className="text-dark">{inspectResult.indexStatusResult.robotsTxtState}</strong></div>
              <div>Izin Indeks: <strong className="text-dark">{inspectResult.indexStatusResult.indexingState}</strong></div>
              <div>Terakhir Di-crawl: <strong className="text-dark">{formatDateTime(inspectResult.indexStatusResult.lastCrawlTime)}</strong></div>
              <div>Crawl Sebagai: <strong className="text-dark">{inspectResult.indexStatusResult.crawledAs || "-"}</strong></div>
              <div className="sm:col-span-2 break-all">Google Canonical: <strong className="text-dark">{inspectResult.indexStatusResult.googleCanonical || "-"}</strong></div>
            </div>
          </div>
        )}
      </div>

      {/* Analytics Section */}
      {analytics && (
        <div className="space-y-5 sm:space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="p-4 sm:p-5 rounded-xl border border-gray-3 bg-white">
              <p className="text-[11px] sm:text-xs uppercase font-bold text-dark-4 leading-snug">Total Klik (28 Hari)</p>
              <p className="text-2xl sm:text-3xl font-black text-blue mt-1">{analytics.totals?.clicks ?? 0}</p>
            </div>
            <div className="p-4 sm:p-5 rounded-xl border border-gray-3 bg-white">
              <p className="text-[11px] sm:text-xs uppercase font-bold text-dark-4 leading-snug">Total Tayangan (28 Hari)</p>
              <p className="text-2xl sm:text-3xl font-black text-dark mt-1">{analytics.totals?.impressions ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <div className="p-4 sm:p-5 rounded-xl border border-gray-3 bg-white space-y-3">
              <h4 className="font-bold text-dark text-base">Halaman Teratas</h4>
              {analytics.pages?.length > 0 ? (
                <div className="divide-y divide-gray-2 max-h-80 overflow-y-auto">
                  {analytics.pages.map((row: any, idx: number) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 py-2.5 text-xs">
                      <span title={row.keys?.[0]} className="font-medium text-dark break-all sm:truncate sm:flex-1">
                        {formatShortPath(row.keys?.[0])}
                      </span>
                      <span className="text-[11px] text-dark-4 whitespace-nowrap">
                        <strong className="text-blue">{row.clicks}</strong> klik · {row.impressions} tayangan · pos {Number(row.position).toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dark-4">Belum ada data halaman.</p>
              )}
            </div>

            <div className="p-4 sm:p-5 rounded-xl border border-gray-3 bg-white space-y-3">
              <h4 className="font-bold text-dark text-base">Kata Kunci (Queries) Teratas</h4>
              {analytics.queries?.length > 0 ? (
                <div className="divide-y divide-gray-2 max-h-80 overflow-y-auto">
                  {analytics.queries.map((row: any, idx: number) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 py-2.5 text-xs">
                      <span className="font-medium text-dark break-words sm:truncate sm:flex-1">{row.keys?.[0]}</span>
                      <span className="text-[11px] text-dark-4 whitespace-nowrap">
                        <strong className="text-blue">{row.clicks}</strong> klik · {row.impressions} tayangan · pos {Number(row.position).toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dark-4">Belum ada data kata kunci.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Google Merchant API Sync Section */}
      <div className="p-4 sm:p-6 rounded-xl border border-gray-3 bg-gray-1/50 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base sm:text-lg text-dark">
              Google Merchant Center API (ID: {merchantStatus?.accountId || "5924154801"})
            </h3>
            {merchantStatus?.serviceAccountEmail && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-dark-4 mt-1 break-all">
                <span>
                  Service Account:{" "}
                  <span className="font-semibold text-dark">{merchantStatus.serviceAccountEmail}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(merchantStatus.serviceAccountEmail);
                    toast.success("Email Service Account disalin!");
                  }}
                  className="px-2 py-0.5 rounded border border-gray-3 bg-white text-[11px] font-bold text-blue hover:bg-blue/5"
                >
                  Salin Email
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={fetchMerchantStatus}
              disabled={merchantLoading}
              className="px-4 py-2 rounded-lg border border-gray-3 bg-white text-dark text-xs font-semibold hover:bg-gray-2 disabled:opacity-50"
            >
              Cek Koneksi API
            </button>
            <button
              type="button"
              onClick={handleSyncMerchant}
              disabled={merchantSyncing || merchantLoading || !merchantStatus?.ready}
              className="px-4 py-2 rounded-lg bg-blue text-white text-xs font-bold hover:bg-blue-dark disabled:opacity-50"
            >
              {merchantSyncing ? "Menyinkronkan..." : "Sinkronkan Produk via API"}
            </button>
          </div>
        </div>

        {merchantStatus?.error && (
          <div className="p-3.5 rounded-lg border border-orange/30 bg-orange/5 text-xs text-dark space-y-2 break-words">
            <p className="font-bold text-orange">Koneksi Merchant API perlu izin / aktivasi:</p>
            <p className="text-dark-4">{merchantStatus.error}</p>
            {String(merchantStatus.error).includes("does not have access") && (
              <p className="text-dark">
                Langkah: Buka <strong>Google Merchant Center (5924154801) → Pengaturan → Akses dan layanan → Pengguna</strong>, lalu tambahkan email Service Account di atas sebagai pengguna (akses <strong>Admin</strong> atau <strong>Standard</strong>), kemudian klik <strong>Cek Koneksi API</strong>.
              </p>
            )}
            {merchantStatus.activationUrl && (
              <a
                href={merchantStatus.activationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-bold text-blue underline"
              >
                Aktifkan Merchant API di Google Cloud Console ↗
              </a>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white p-3.5 rounded-lg border border-gray-3">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={excludeLocalListings && !storeCodeInput.trim()}
              disabled={Boolean(storeCodeInput.trim())}
              onChange={(e) => setExcludeLocalListings(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-dark-4">
              <strong className="text-dark block">Kecualikan Inventaris Lokal (Online Saja)</strong>
              Menambahkan <code className="bg-gray-1 px-1 rounded">excludedDestinations</code> agar tidak terkena error &ldquo;Data inventaris lokal tidak ada&rdquo;.
            </span>
          </label>
          <div className="space-y-1">
            <label className="font-semibold text-dark block">
              Kode Toko Fisik / Store Code (Opsional)
            </label>
            <input
              type="text"
              value={storeCodeInput}
              onChange={(e) => setStoreCodeInput(e.target.value)}
              placeholder="Kosongkan jika fokus Online"
              className="w-full px-3 py-1.5 rounded-lg border border-gray-3 bg-gray-1/40 text-dark outline-none focus:border-blue"
            />
          </div>
        </div>

        {Array.isArray(merchantStatus?.dataSources) &&
          merchantStatus.dataSources.filter((ds: any) => ds.isPrimaryApi).length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
              <label className="font-semibold text-dark shrink-0">Sumber Data API:</label>
              <select
                value={selectedDataSourceId}
                onChange={(e) => setSelectedDataSourceId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-gray-3 bg-white text-dark font-medium outline-none focus:border-blue"
              >
                {merchantStatus.dataSources
                  .filter((ds: any) => ds.isPrimaryApi)
                  .map((ds: any) => (
                    <option key={ds.dataSourceId} value={ds.dataSourceId}>
                      {ds.displayName} (ID: {ds.dataSourceId} · {ds.contentLanguage}/{ds.feedLabel})
                    </option>
                  ))}
              </select>
            </div>
          )}

        {merchantSyncResult && (
          <div className="p-3.5 rounded-lg border border-gray-3 bg-white text-xs space-y-1">
            <p className="font-bold text-dark">
              Hasil Sinkronisasi ({merchantSyncResult.dataSource?.displayName}):{" "}
              <span className="text-green">{merchantSyncResult.synced} berhasil</span>
              {merchantSyncResult.failed > 0 && (
                <span className="text-red ml-2">{merchantSyncResult.failed} gagal</span>
              )}
            </p>
            {Array.isArray(merchantSyncResult.errors) && merchantSyncResult.errors.length > 0 && (
              <ul className="list-disc pl-5 text-red space-y-0.5">
                {merchantSyncResult.errors.slice(0, 5).map((e: any) => (
                  <li key={e.offerId}>
                    {e.offerId} ({e.title}): {e.error}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSearchConsole;
