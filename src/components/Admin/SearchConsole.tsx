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

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-dark">Google Search Console</h2>
          <p className="text-sm text-dark-4 mt-1">
            Properti aktif: <span className="font-semibold text-dark">{siteUrl}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="px-4 py-2.5 rounded-lg border border-gray-3 bg-gray-1 text-dark font-semibold text-xs uppercase tracking-wider hover:bg-gray-2 transition-all disabled:opacity-50"
          >
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={handleSubmitSitemap}
            disabled={submittingSitemap || !configured}
            className="px-5 py-2.5 rounded-lg bg-blue text-white font-bold text-xs uppercase tracking-wider hover:bg-blue-dark transition-all shadow-sm disabled:opacity-50"
          >
            {submittingSitemap ? "Mengirim..." : "Submit Sitemap Utama"}
          </button>
        </div>
      </div>

      {!configured && (
        <div className="p-5 rounded-xl border border-orange/30 bg-orange/5 text-sm text-dark space-y-2">
          <p className="font-bold text-orange">Kredensial Google Search Console belum aktif di server ini.</p>
          <p className="text-dark-4">
            Tambahkan environment variable berikut di <code className="bg-white px-1.5 py-0.5 rounded border border-gray-3">.env</code> atau Vercel Environment Variables:
          </p>
          <ul className="list-disc pl-5 text-xs text-dark-4 space-y-1">
            <li><code>GOOGLE_SERVICE_ACCOUNT_EMAIL</code></li>
            <li><code>GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY</code></li>
            <li><code>GOOGLE_SEARCH_CONSOLE_SITE_URL</code> (default: <code>sc-domain:seragamgrosir.com</code>)</li>
          </ul>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl border border-red/20 bg-red/5 text-sm text-red">
          {errorMsg}
        </div>
      )}

      {/* Sitemaps Section */}
      <div className="p-6 rounded-xl border border-gray-3 bg-gray-1/50 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg text-dark">Status Sitemap</h3>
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
          <div className="overflow-x-auto bg-white rounded-lg border border-gray-3">
            <table className="w-full text-left text-sm">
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
        ) : (
          <p className="text-sm text-dark-4">Belum ada sitemap yang terdaftar. Klik tombol &quot;Submit Sitemap Utama&quot; di atas.</p>
        )}
      </div>

      {/* URL Inspection Section */}
      <div className="p-6 rounded-xl border border-gray-3 bg-white space-y-4">
        <h3 className="font-bold text-lg text-dark">Inspeksi Status Indeks URL</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={inspectUrl}
            onChange={(e) => setInspectUrl(e.target.value)}
            placeholder="https://seragamgrosir.com/blogs/..."
            className="flex-1 p-3 border border-gray-3 rounded-lg outline-none focus:border-blue text-sm"
          />
          <button
            type="button"
            onClick={() => handleInspectUrl()}
            disabled={inspecting || !configured}
            className="px-6 py-3 rounded-lg bg-dark text-white font-bold text-xs uppercase tracking-wider hover:bg-blue transition-all disabled:opacity-50"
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
              className="px-3 py-1 rounded-full bg-gray-1 hover:bg-blue/10 hover:text-blue text-xs font-medium text-dark-4 transition-all"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {inspectResult?.indexStatusResult && (
          <div className="mt-4 p-4 rounded-xl border border-gray-3 bg-gray-1/40 space-y-2 text-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-dark break-all">{inspectResult.url}</span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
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
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl border border-gray-3 bg-white">
              <p className="text-xs uppercase font-bold text-dark-4">Total Klik Pencarian (28 Hari)</p>
              <p className="text-3xl font-black text-blue mt-1">{analytics.totals?.clicks ?? 0}</p>
            </div>
            <div className="p-5 rounded-xl border border-gray-3 bg-white">
              <p className="text-xs uppercase font-bold text-dark-4">Total Tayangan / Impressions (28 Hari)</p>
              <p className="text-3xl font-black text-dark mt-1">{analytics.totals?.impressions ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-gray-3 bg-white space-y-3">
              <h4 className="font-bold text-dark">Halaman Teratas</h4>
              {analytics.pages?.length > 0 ? (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {analytics.pages.map((row: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between gap-3 py-2 border-b border-gray-2 last:border-0 text-xs">
                      <span className="text-dark truncate flex-1">{row.keys?.[0]}</span>
                      <span className="text-dark-4 whitespace-nowrap">
                        <strong className="text-blue">{row.clicks}</strong> klik · {row.impressions} tayangan · pos {Number(row.position).toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dark-4">Belum ada data halaman.</p>
              )}
            </div>

            <div className="p-5 rounded-xl border border-gray-3 bg-white space-y-3">
              <h4 className="font-bold text-dark">Kata Kunci (Queries) Teratas</h4>
              {analytics.queries?.length > 0 ? (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {analytics.queries.map((row: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between gap-3 py-2 border-b border-gray-2 last:border-0 text-xs">
                      <span className="font-medium text-dark truncate flex-1">{row.keys?.[0]}</span>
                      <span className="text-dark-4 whitespace-nowrap">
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
    </div>
  );
};

export default AdminSearchConsole;
