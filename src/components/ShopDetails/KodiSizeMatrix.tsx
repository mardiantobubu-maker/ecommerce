"use client";
import React from "react";
import { KODI_SIZE, pcsToNextKodi, pcsToKodi, isValidKodiQuantity, formatRupiah } from "@/utils/kodiPricing";

export interface ColorVariant {
  label: string;    // e.g. "Putih (Baju)"
  value: string;    // CSS color e.g. "white"
  type: string;     // "baju" | "celana"
}

interface KodiSizeMatrixProps {
  sizes: string[];
  colors: ColorVariant[];
  values: { [key: string]: number }; // Key format: "size-label"
  onChange: (key: string, value: number) => void;
  unitPrice: number;
  unitPricePendek: number;
  unitPricePanjang: number;
  sizePrices: { [size: string]: { [variation: string]: number } };
  selectedSize: string;
  setSelectedSize: (s: string) => void;
  activeSleeve: string;
  setSleeveType: (s: string) => void;
}

const WALKTHROUGH_STORAGE_KEY = "seragamgrosir_kodi_walkthrough_seen_v1";
const WALKTHROUGH_CLOSE_EVENT = "seragamgrosir:kodi-walkthrough-close";

// Shared across responsive mobile/desktop instances mounted for the same page visit.
let mountedMatrixCount = 0;
let autoShowRoute: string | null = null;
let resetAutoShowTimer: number | null = null;

const WALKTHROUGH_STEPS = [
  {
    id: "color",
    title: "Pilih Warna & Jenis",
    description:
      "Buka menu pilihan pertama lalu pilih warna dan jenis seragam yang ingin dipesan (contoh: Putih Pendek, atau Putih Panjang).",
    tip: "Setiap kombinasi warna & jenis dapat memiliki harga berbeda.",
  },
  {
    id: "size",
    title: "Pilih Ukuran",
    description:
      "Pilih ukuran seragam pada menu pilihan yang tersedia (contoh: 25/26). Pastikan ukurannya sudah sesuai, ya!",
    tip: "Cek tab Panduan Ukuran di bawah halaman jika ragu memilih ukuran.",
  },
  {
    id: "qty",
    title: "Atur Jumlah Unit (Kelipatan 5)",
    description:
      "Tekan tombol + atau − untuk menambah/mengurangi 5 unit sekaligus, atau ketik jumlah langsung di kolom angka.",
    tip: "Minimal 5 unit per pesanan. Jika mengetik angka selain kelipatan 5, sistem otomatis membulatkan ke atas.",
  },
  {
    id: "summary",
    title: "Cek Rincian & Campur Varian",
    description:
      "Semua varian dengan jumlah > 0 tampil di bagian Rincian Terpilih lengkap dengan subtotal harga dan tombol hapus (×). Ulangi Langkah 1–3 untuk mencampur ukuran atau warna lain.",
    tip: "Setelah total unit sesuai, klik TAMBAH KERANJANG atau BELI SEKARANG. Diskon 2% untuk 5+ kodi (100+ unit) dan 5% untuk 10+ kodi (200+ unit).",
  },
] as const;

const KodiSizeMatrix: React.FC<KodiSizeMatrixProps> = ({ sizes, colors, values, onChange, unitPrice, unitPricePendek, unitPricePanjang, sizePrices, selectedSize, setSelectedSize, activeSleeve, setSleeveType }) => {
  const [activeColorLabel, setActiveColorLabel] = React.useState(colors?.[0]?.label || "");
  const [walkthroughStep, setWalkthroughStep] = React.useState<number | null>(null);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const colorStepRef = React.useRef<HTMLDivElement>(null);
  const sizeStepRef = React.useRef<HTMLDivElement>(null);
  const qtyStepRef = React.useRef<HTMLDivElement>(null);
  const summaryStepRef = React.useRef<HTMLDivElement>(null);
  const hasUserNavigatedRef = React.useRef(false);
  const hasColors = Boolean(colors && colors.length > 0);

  React.useEffect(() => {
    if (!hasColors) return;

    if (resetAutoShowTimer !== null) {
      window.clearTimeout(resetAutoShowTimer);
      resetAutoShowTimer = null;
    }
    mountedMatrixCount += 1;

    const currentRoute = `${window.location.pathname}${window.location.search}`;
    try {
      const seen = window.localStorage.getItem(WALKTHROUGH_STORAGE_KEY);
      if (!seen) {
        autoShowRoute = currentRoute;
        window.localStorage.setItem(WALKTHROUGH_STORAGE_KEY, "1");
        setWalkthroughStep(0);
      } else if (autoShowRoute === currentRoute) {
        setWalkthroughStep(0);
      }
    } catch {
      // Ignore storage access errors (private mode, blocked storage)
    }

    const handleSyncClose = () => setWalkthroughStep(null);
    window.addEventListener(WALKTHROUGH_CLOSE_EVENT, handleSyncClose);

    return () => {
      window.removeEventListener(WALKTHROUGH_CLOSE_EVENT, handleSyncClose);
      mountedMatrixCount = Math.max(0, mountedMatrixCount - 1);
      if (mountedMatrixCount === 0) {
        resetAutoShowTimer = window.setTimeout(() => {
          autoShowRoute = null;
          resetAutoShowTimer = null;
        }, 0);
      }
    };
  }, [hasColors]);

  const closeWalkthrough = React.useCallback(() => {
    autoShowRoute = null;
    setWalkthroughStep(null);
    try {
      window.localStorage.setItem(WALKTHROUGH_STORAGE_KEY, "1");
    } catch {
      // Ignore storage access errors
    }
    window.dispatchEvent(new Event(WALKTHROUGH_CLOSE_EVENT));
  }, []);

  const goToWalkthroughStep = React.useCallback((nextStep: number | ((prev: number) => number)) => {
    hasUserNavigatedRef.current = true;
    setWalkthroughStep((prev) => {
      if (prev === null) return null;
      const target = typeof nextStep === "function" ? nextStep(prev) : nextStep;
      return Math.max(0, Math.min(WALKTHROUGH_STEPS.length - 1, target));
    });
  }, []);

  React.useEffect(() => {
    if (walkthroughStep === null) return;

    const isVisibleInstance = () =>
      Boolean(containerRef.current && containerRef.current.getClientRects().length > 0);

    const targetMap = [colorStepRef, sizeStepRef, qtyStepRef, summaryStepRef];
    if (hasUserNavigatedRef.current && isVisibleInstance()) {
      targetMap[walkthroughStep]?.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isVisibleInstance()) return;
      if (e.key === "Escape") {
        closeWalkthrough();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        goToWalkthroughStep((prev) => prev + 1);
      } else if (e.key === "ArrowLeft") {
        goToWalkthroughStep((prev) => prev - 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [walkthroughStep, closeWalkthrough, goToWalkthroughStep]);

  if (!colors || colors.length === 0) return null;

  const isGuideActive = walkthroughStep !== null;
  const currentGuide = isGuideActive ? WALKTHROUGH_STEPS[walkthroughStep] : null;
  const getStepHighlightClass = (stepIndex: number) => {
    if (!isGuideActive) return "";
    if (walkthroughStep === stepIndex) {
      return "relative z-20 rounded-2xl ring-2 ring-blue ring-offset-2 ring-offset-white bg-blue/[0.03] p-2.5 -m-2.5 transition-all duration-300";
    }
    return "opacity-50 transition-all duration-300";
  };

  const totalPcs = Object.values(values).reduce((sum, v) => sum + v, 0);
  const currentKodi = pcsToKodi(totalPcs);
  const nextKodiNeed = pcsToNextKodi(totalPcs);
  const isValid = isValidKodiQuantity(totalPcs);

  const progress = ((totalPcs % KODI_SIZE) / KODI_SIZE) * 100;

  // Use the dynamic sizes from Admin if available, otherwise use a generic standard
  const displaySizes = sizes.length > 0 ? sizes : ["7,8", "9,10", "11,12", "13,14", "15,16", "17,18", "19,20"];

  const activeColorItem = colors.find(c => c.label === activeColorLabel) || colors[0];
  const targetSizes = displaySizes;

  const currentKey = `${selectedSize}-${activeColorItem.label}`;
  const currentVal = values[currentKey] || 0;

  // Get only sizes that have quantity > 0 for the summary list
  const selectedVariants = Object.entries(values).filter(([_, val]) => val > 0);

  return (
    <div ref={containerRef} className="p-0 transition-all duration-300">
      <div className="flex flex-col gap-6 mb-8">
        <div>
          <h3 className="font-black text-[21px] tracking-tight text-center sm:text-left" style={{ color: '#212121' }}>Kombinasi Ukuran & Warna</h3>
          <p className="text-[14px] font-bold opacity-60 text-center sm:text-left" style={{ color: '#212121' }}>Atur rincian varian pesanan Anda</p>
        </div>

        {/* First-time interactive walkthrough panel */}
        {isGuideActive && currentGuide && (
          <div
            role="region"
            aria-label="Panduan penggunaan Kombinasi Ukuran dan Warna"
            className="rounded-2xl border-2 border-blue/30 bg-blue/5 p-4 sm:p-5 shadow-sm animate-fadeIn"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue text-white text-xs font-black shrink-0">
                  {walkthroughStep + 1}
                </span>
                <div>
                  <span className="block text-[11px] font-black uppercase tracking-widest text-blue">
                    Langkah {walkthroughStep + 1} dari {WALKTHROUGH_STEPS.length}
                  </span>
                  <h4 className="font-black text-sm sm:text-base text-dark leading-tight">
                    {currentGuide.title}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={closeWalkthrough}
                aria-label="Tutup panduan"
                className="p-1.5 rounded-lg text-dark-4 hover:text-dark hover:bg-white transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="h-1.5 w-full bg-white/80 rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-blue rounded-full transition-all duration-300"
                style={{ width: `${((walkthroughStep + 1) / WALKTHROUGH_STEPS.length) * 100}%` }}
              />
            </div>

            <p className="text-xs sm:text-sm text-dark leading-relaxed font-medium mb-2">
              {currentGuide.description}
            </p>
            <p className="text-xs text-blue font-bold bg-white/80 border border-blue/10 rounded-lg px-3 py-2 mb-4">
              Tip: {currentGuide.tip}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {WALKTHROUGH_STEPS.map((step, idx) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => goToWalkthroughStep(idx)}
                    aria-label={`Ke langkah ${idx + 1}: ${step.title}`}
                    className={`h-2 rounded-full transition-all ${idx === walkthroughStep ? "w-6 bg-blue" : "w-2 bg-blue/25 hover:bg-blue/50"
                      }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeWalkthrough}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-dark-4 hover:text-dark transition-colors"
                >
                  Lewati
                </button>
                <button
                  type="button"
                  onClick={() => goToWalkthroughStep((prev) => prev - 1)}
                  disabled={walkthroughStep === 0}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-3 bg-white text-dark text-xs font-bold hover:border-blue hover:text-blue disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Kembali
                </button>
                {walkthroughStep < WALKTHROUGH_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => goToWalkthroughStep((prev) => prev + 1)}
                    className="px-4 py-1.5 rounded-lg bg-blue text-white text-xs font-black hover:bg-blue-dark transition-colors"
                  >
                    Lanjut
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeWalkthrough}
                    className="px-4 py-1.5 rounded-lg bg-blue text-white text-xs font-black hover:bg-blue-dark transition-colors"
                  >
                    Selesai
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Color Selection */}
          <div ref={colorStepRef} className={`flex flex-col gap-2 ${getStepHighlightClass(0)}`}>
            <span className="flex items-center gap-2 text-[16px] font-black text-blue">
              <span>1. Pilih Warna & Jenis</span>
              {walkthroughStep === 0 && (
                <span className="text-[10px] font-black uppercase tracking-wider bg-blue text-white px-2 py-0.5 rounded-full">
                  Aktif
                </span>
              )}
            </span>
            <div className="relative">
              <select
                value={activeColorLabel}
                onChange={(e) => {
                  const newVal = e.target.value;
                  setActiveColorLabel(newVal);

                  // Determine variation type dynamically from label
                  const labelLower = newVal.toLowerCase();
                  let newType = "pendek";
                  if (labelLower.includes("panjang")) newType = "panjang";
                  else if (labelLower.includes("sd")) newType = "sd";
                  else if (labelLower.includes("smp")) newType = "smp";
                  else if (labelLower.includes("sma")) newType = "sma";
                  else if (labelLower.includes("smk")) newType = "smk";
                  else if (labelLower.includes("pramuka")) newType = "pramuka";

                  setSleeveType(newType);
                }}
                className="w-full bg-white border-2 border-gray-2 rounded-xl px-4 py-3.5 font-bold text-sm text-dark outline-none focus:border-blue focus:ring-4 focus:ring-blue/10 transition-all shadow-sm cursor-pointer appearance-none"
              >
                {colors.map(c => (
                  <option key={c.label} value={c.label}>{c.label}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-dark-4">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>

          {/* Size Selection Dropdown */}
          <div ref={sizeStepRef} className={`flex flex-col gap-2 ${getStepHighlightClass(1)}`}>
            <span className="flex items-center gap-2 text-[16px] font-black text-blue">
              <span>2. Pilih Ukuran</span>
              {walkthroughStep === 1 && (
                <span className="text-[10px] font-black uppercase tracking-wider bg-blue text-white px-2 py-0.5 rounded-full">
                  Aktif
                </span>
              )}
            </span>
            <div className="relative">
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full bg-white border-2 border-gray-2 rounded-xl px-4 py-3.5 font-bold text-sm text-dark outline-none focus:border-blue focus:ring-4 focus:ring-blue/10 transition-all shadow-sm cursor-pointer appearance-none"
              >
                {targetSizes.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-dark-4">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Quantity Counter for Selected Size */}
        <div ref={qtyStepRef} className={`p-0 animate-fadeIn ${getStepHighlightClass(2)}`}>
          <div className="flex flex-col items-center justify-center gap-6">
            <div className="flex items-center justify-center gap-3 sm:gap-4 min-w-0 w-full text-center">
              <div className="min-w-[56px] h-14 px-2 rounded-full bg-blue text-white flex items-center justify-center font-black text-sm sm:text-base leading-none tracking-tight shadow-md">
                {selectedSize}
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 text-[16px] font-black text-[#212121]">
                  <span>Input Jumlah Unit</span>
                  {walkthroughStep === 2 && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-blue text-white px-2 py-0.5 rounded-full">
                      Aktif
                    </span>
                  )}
                </span>
                <p className="font-bold text-[14px] text-dark truncate">{activeColorItem?.label}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2 w-full items-center">
              <div className="flex items-center bg-gray-2 rounded-xl overflow-hidden h-14 w-full max-w-[220px] shadow-inner transition-all focus-within:ring-2 focus-within:ring-blue/20">
                <button
                  type="button"
                  onClick={() => onChange(currentKey, Math.max(0, currentVal - 5))}
                  className="w-14 h-full hover:bg-gray-2 transition-colors text-dark font-black text-xl"
                >
                  -
                </button>
                <input
                  type="number"
                  step="5"
                  value={currentVal}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 0;
                    const rounded = Math.ceil(val / 5) * 5;
                    onChange(currentKey, rounded);
                  }}
                  className="w-full text-center bg-transparent focus:outline-none font-black text-dark text-lg border-x-2 border-gray-3"
                />
                <button
                  type="button"
                  onClick={() => onChange(currentKey, currentVal + 5)}
                  className="w-14 h-full hover:bg-gray-2 transition-colors text-dark font-black text-xl"
                >
                  +
                </button>
              </div>
              <p className="text-[14px] font-black text-blue uppercase tracking-widest text-center italic opacity-70">
                Kelipatan 5 Unit per Varian
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Summary List */}
      {(selectedVariants.length > 0 || walkthroughStep === 3) && (
        <div ref={summaryStepRef} className={`animate-fadeIn ${getStepHighlightClass(3)}`}>
          <div className="flex items-center gap-2 mb-4">
            <span className="text-[14px] font-black text-[#212121]">Rincian Terpilih</span>
            {walkthroughStep === 3 && (
              <span className="text-[10px] font-black uppercase tracking-wider bg-blue text-white px-2 py-0.5 rounded-full">
                Aktif
              </span>
            )}
            <div className="h-[1px] flex-1 bg-gray-3"></div>
          </div>
          {selectedVariants.length > 0 ? (
            <div className="space-y-2">
              {selectedVariants.map(([key, val]) => {
                const [size, ...colorParts] = key.split("-");
                const color = colorParts.join("-");
                const labelLower = color.toLowerCase();
                let type = "pendek";
                if (labelLower.includes("panjang")) type = "panjang";
                else if (labelLower.includes("sd")) type = "sd";
                else if (labelLower.includes("smp")) type = "smp";
                else if (labelLower.includes("sma")) type = "sma";
                else if (labelLower.includes("smk")) type = "smk";
                else if (labelLower.includes("pramuka")) type = "pramuka";

                const customPrice = sizePrices?.[size]?.[type];
                const activeUnitPrice = customPrice
                  ? customPrice
                  : type === "panjang"
                    ? unitPricePanjang
                    : unitPricePendek;

                return (
                  <div key={key} className="py-4 border-b border-gray-3 group hover:border-blue transition-all space-y-3 sm:space-y-3.5">
                    {/* Row 1: Varian, Unit & Hapus */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="px-2.5 py-1.5 rounded-lg bg-blue/5 text-[11px] sm:text-[12px] font-black text-blue border border-blue/10 uppercase truncate max-w-[65%]">
                        {color}
                      </span>
                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="text-[13px] sm:text-[14px] font-black text-dark uppercase tracking-tight whitespace-nowrap">
                          {val} Unit
                        </span>
                        <button
                          type="button"
                          onClick={() => onChange(key, 0)}
                          className="text-red hover:bg-red/5 p-1.5 -mr-1.5 rounded-lg transition-all border border-transparent hover:border-red/10"
                          title="Hapus"
                          aria-label={`Hapus ${color} ukuran ${size}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
                        </button>
                      </div>
                    </div>

                    {/* Row 2: Size & Subtotal (sejajar) */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[12px] font-bold text-[#212121] uppercase opacity-70">Size</span>
                        <span className="min-w-[34px] h-8.5 px-2.5 rounded-lg bg-gray-2 flex items-center justify-center text-[12px] font-black text-blue whitespace-nowrap">{size}</span>
                      </div>
                      <span className="text-[17px] sm:text-[18px] font-bold text-blue leading-none whitespace-nowrap">
                        {formatRupiah(activeUnitPrice * val)}
                      </span>
                    </div>

                    {/* Row 3: Harga Satuan */}
                    <div className="flex justify-end">
                      <span className="inline-flex items-baseline gap-1 px-2.5 py-1.5 rounded-lg bg-blue/5 border border-blue/10 text-[10px] sm:text-[11px] font-black text-blue uppercase leading-none whitespace-nowrap">
                        <span>Harga Satuan:</span>
                        <span className="text-[14px]">{formatRupiah(activeUnitPrice)}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border-2 border-dashed border-blue/25 bg-white px-4 py-5 text-center">
              <p className="text-xs sm:text-sm font-bold text-dark mb-1">Belum ada varian terpilih</p>
              <p className="text-xs text-dark-4 leading-relaxed">
                Setelah Anda menambahkan minimal 5 unit di Langkah 3, rincian warna, ukuran, subtotal harga, dan tombol hapus (×) akan muncul otomatis di sini.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default KodiSizeMatrix;
