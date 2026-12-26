import React, { useState, useEffect, useRef } from "react";
import {
  DEFAULT_SHIPPING_COURIERS,
  type ShippingServiceOption,
} from "@/lib/rajaongkir";

interface ShippingOption {
  id: string;
  label: string;
  subLabel?: string;
  description: string;
  estimasi: string;
  price: number;
  service?: string;
  services?: ShippingServiceOption[];
  source?: "rajaongkir" | "fallback";
  logo?: string;
  logoColor?: string;
}

const SHIPPING_OPTIONS: ShippingOption[] = [
  {
    id: "free",
    label: "Ambil di Toko",
    description: "Gratis biaya pengiriman untuk pengambilan langsung.",
    estimasi: "",
    price: 0,
  },
  {
    id: "jne",
    label: "JNE",
    subLabel: "REG",
    description: "Estimasi 2-3 hari kerja.",
    estimasi: "2-3 hari",
    price: 20000,
    service: "REG",
    logo: "JNE",
    logoColor: "bg-[#00529C]/5 border border-[#00529C]/30 text-[#00529C]",
  },
  {
    id: "jnt",
    label: "J&T",
    subLabel: "EZ",
    description: "Estimasi 1-3 hari kerja.",
    estimasi: "1-3 hari",
    price: 18000,
    service: "EZ",
    logo: "J&T",
    logoColor: "bg-[#ED1C24]/5 border border-[#ED1C24]/30 text-[#ED1C24]",
  },
  {
    id: "tiki",
    label: "TIKI",
    subLabel: "REG",
    description: "Estimasi 2-4 hari kerja.",
    estimasi: "2-4 hari",
    price: 19000,
    service: "REG",
    logo: "TIKI",
    logoColor: "bg-[#0F4C81]/5 border border-[#0F4C81]/30 text-[#0F4C81]",
  },
  {
    id: "pos",
    label: "POS Indonesia",
    subLabel: "Pos Reguler",
    description: "Estimasi 2-4 hari kerja.",
    estimasi: "2-4 hari",
    price: 17000,
    service: "Pos Reguler",
    logo: "POS",
    logoColor: "bg-[#F26522]/5 border border-[#F26522]/30 text-[#F26522]",
  },
  {
    id: "anteraja",
    label: "Anteraja",
    subLabel: "REG",
    description: "Estimasi 2-5 hari kerja.",
    estimasi: "2-5 hari",
    price: 17000,
    service: "REG",
    logo: "ANTERAJA",
    logoColor: "bg-[#E91E63]/5 border border-[#E91E63]/30 text-[#E91E63]",
  },
  {
    id: "wahana",
    label: "Wahana",
    subLabel: "Express",
    description: "Estimasi 2-4 hari kerja.",
    estimasi: "2-4 hari",
    price: 16000,
    service: "Express",
    logo: "WAHANA",
    logoColor: "bg-[#0B5394]/5 border border-[#0B5394]/30 text-[#0B5394]",
  },
  {
    id: "spx",
    label: "SPX Express",
    subLabel: "SPX Standard",
    description: "Estimasi 2-4 hari kerja.",
    estimasi: "2-4 hari",
    price: 16500,
    service: "SPX Standard",
    logo: "SPX",
    logoColor: "bg-[#EE4D2D]/5 border border-[#EE4D2D]/30 text-[#EE4D2D]",
  },
];

interface ShippingMethodProps {
  onShippingChange?: (
    method: string,
    cost: number,
    courier: string,
    service?: string
  ) => void;
  onLoadingChange?: (loading: boolean) => void;
  defaultOpen?: boolean;
  isBooking?: boolean;
  totalWeight?: number; // in grams
  items?: Array<{ id: number | string; quantity: number; weight?: number }>;
  destination?: {
    kelurahan?: string;
    kecamatan?: string;
    kota?: string;
    provinsi?: string;
    kodePos?: string;
    destinationId?: number | string;
  };
}

const CLIENT_CACHE_PREFIX = "shipping_rate_cache_v1_";
const CLIENT_LIVE_TTL_MS = 30 * 60 * 1000; // 30 menit
const CLIENT_RATE_LIMIT_TTL_MS = 5 * 60 * 1000; // 5 menit
const CLIENT_FALLBACK_TTL_MS = 2 * 60 * 1000; // 2 menit
const clientRateMemoryCache = new Map<
  string,
  { data: any; expiresAt: number }
>();

function readClientRateCache(key: string): any | null {
  const now = Date.now();
  const mem = clientRateMemoryCache.get(key);
  if (mem) {
    if (mem.expiresAt > now) return mem.data;
    clientRateMemoryCache.delete(key);
  }
  try {
    const raw = sessionStorage.getItem(`${CLIENT_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.expiresAt > now && parsed.data) {
      clientRateMemoryCache.set(key, parsed);
      return parsed.data;
    }
    sessionStorage.removeItem(`${CLIENT_CACHE_PREFIX}${key}`);
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeClientRateCache(key: string, data: any): void {
  const ttlMs =
    data?.source === "rajaongkir"
      ? CLIENT_LIVE_TTL_MS
      : data?.fallbackReason === "rate_limited"
      ? CLIENT_RATE_LIMIT_TTL_MS
      : CLIENT_FALLBACK_TTL_MS;
  const entry = { data, expiresAt: Date.now() + ttlMs };
  clientRateMemoryCache.set(key, entry);
  try {
    sessionStorage.setItem(
      `${CLIENT_CACHE_PREFIX}${key}`,
      JSON.stringify(entry)
    );
  } catch {
    // Ignore storage quota errors
  }
}

const ShippingMethod = ({
  onShippingChange,
  onLoadingChange,
  defaultOpen = false,
  isBooking = false,
  totalWeight = 1000,
  items = [],
  destination,
}: ShippingMethodProps) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [shippingMethod, setShippingMethod] = useState("free");
  const [selectedServiceByCourier, setSelectedServiceByCourier] = useState<
    Record<string, string>
  >({});
  const [isLoading, setIsLoading] = useState(false);
  const [rateSource, setRateSource] = useState<"rajaongkir" | "fallback" | null>(
    null
  );
  const [resolvedRoute, setResolvedRoute] = useState<{
    originLabel?: string;
    destinationLabel?: string | null;
  }>({});
  const [calculatedOptions, setCalculatedOptions] =
    useState<ShippingOption[]>(SHIPPING_OPTIONS);

  const onShippingChangeRef = useRef(onShippingChange);
  onShippingChangeRef.current = onShippingChange;

  const onLoadingChangeRef = useRef(onLoadingChange);
  onLoadingChangeRef.current = onLoadingChange;

  useEffect(() => {
    onLoadingChangeRef.current?.(isLoading);
  }, [isLoading]);

  const shippingMethodRef = useRef(shippingMethod);
  shippingMethodRef.current = shippingMethod;

  const selectedServiceRef = useRef(selectedServiceByCourier);
  selectedServiceRef.current = selectedServiceByCourier;

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const itemsSignature = items
    .map((i) => `${i.id}:${i.quantity}:${i.weight ?? ""}`)
    .sort()
    .join("|");

  // Filter options based on booking status and sort paid couriers descending by price
  const visibleOptions = (
    isBooking
      ? calculatedOptions.filter((opt) => opt.id !== "free")
      : calculatedOptions
  )
    .slice()
    .sort((a, b) => {
      if (a.id === "free") return -1;
      if (b.id === "free") return 1;
      return b.price - a.price;
    });

  const cleanZip = String(destination?.kodePos || "").trim();
  const cleanKota = String(destination?.kota || "").trim();
  const cleanKec = String(destination?.kecamatan || "").trim();
  const cleanKel = String(destination?.kelurahan || "").trim();
  const cleanProv = String(destination?.provinsi || "").trim();
  const cleanDestId = destination?.destinationId
    ? String(destination.destinationId).trim()
    : "";

  const hasDestinationQuery = Boolean(cleanKota || cleanZip || cleanKec);
  const hasCompleteDestination = Boolean(
    cleanDestId ||
      /^\d{5}$/.test(cleanZip) ||
      (cleanKota.length >= 3 &&
        (cleanKec.length >= 3 || cleanProv.length >= 3))
  );
  const shouldFetchRates = isOpen || isBooking;

  // Fetch real shipping rates from RajaOngkir (Komerce) API via /api/shipping/cost with caching & quota protection
  useEffect(() => {
    if (
      !shouldFetchRates ||
      !hasCompleteDestination ||
      !totalWeight ||
      totalWeight <= 0
    ) {
      setIsLoading(false);
      return;
    }

    const applyApiData = (data: any) => {
      const apiOptions = data?.options || {};
      const weightInKg = Math.max(1, Math.ceil(totalWeight / 1000));

      setRateSource(data?.source === "rajaongkir" ? "rajaongkir" : "fallback");
      setResolvedRoute({
        originLabel: data?.originLabel,
        destinationLabel: data?.destinationLabel,
      });

      const updatedOptions: ShippingOption[] = SHIPPING_OPTIONS.map((opt) => {
        if (opt.id === "free") return opt;
        const apiOpt = apiOptions[opt.id];
        if (!apiOpt) return opt;

        const availableServices: ShippingServiceOption[] = Array.isArray(
          apiOpt.services
        )
          ? apiOpt.services
          : [];
        const chosenServiceKey = selectedServiceRef.current[opt.id];
        const chosenService =
          availableServices.find((s) => s.service === chosenServiceKey) ||
          availableServices.find((s) => s.service === apiOpt.service) ||
          availableServices[0];

        const activePrice =
          chosenService?.cost ?? Number(apiOpt.cost || opt.price);
        const activeEstimasi =
          chosenService?.etd || apiOpt.estimasi || opt.estimasi;
        const activeServiceName =
          chosenService?.service || apiOpt.service || opt.subLabel || "REG";
        const optionSource: "rajaongkir" | "fallback" =
          apiOpt.source === "rajaongkir" ? "rajaongkir" : "fallback";

        return {
          ...opt,
          price: activePrice,
          estimasi: activeEstimasi,
          service: activeServiceName,
          subLabel: activeServiceName,
          services: availableServices,
          source: optionSource,
          description:
            chosenService?.description ||
            (weightInKg > 30
              ? `Layanan ${activeServiceName} (${activeEstimasi})`
              : `Estimasi ${activeEstimasi} kerja.`),
        };
      });

      setCalculatedOptions(updatedOptions);

      const activeCourier = updatedOptions.find(
        (o) => o.id === shippingMethodRef.current
      );
      if (activeCourier && activeCourier.id !== "free") {
        onShippingChangeRef.current?.(
          activeCourier.id,
          activeCourier.price,
          activeCourier.label,
          activeCourier.service
        );
      }
    };

    const cacheKey = JSON.stringify({
      destId: cleanDestId,
      zip: cleanZip,
      kel: cleanKel.toLowerCase(),
      kec: cleanKec.toLowerCase(),
      kota: cleanKota.toLowerCase(),
      prov: cleanProv.toLowerCase(),
      weight: totalWeight,
      items: itemsSignature,
      couriers: DEFAULT_SHIPPING_COURIERS,
    });

    const cached = readClientRateCache(cacheKey);
    if (cached) {
      applyApiData(cached);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/shipping/cost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            destination: {
              destinationId: cleanDestId || undefined,
              kelurahan: cleanKel,
              kecamatan: cleanKec,
              kota: cleanKota,
              provinsi: cleanProv,
              kodePos: cleanZip,
            },
            weight: totalWeight,
            items: itemsRef.current.map((i) => ({
              id: i.id,
              quantity: i.quantity,
              weight: i.weight,
            })),
            couriers: [...DEFAULT_SHIPPING_COURIERS],
          }),
        });

        if (!response.ok) return;
        const data = await response.json();
        writeClientRateCache(cacheKey, data);
        applyApiData(data);
      } catch (error: any) {
        if (error?.name !== "AbortError") {
          console.error("Gagal mengambil data ongkir:", error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 800);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    shouldFetchRates,
    hasCompleteDestination,
    cleanDestId,
    cleanKel,
    cleanKec,
    cleanKota,
    cleanProv,
    cleanZip,
    totalWeight,
    itemsSignature,
  ]);

  // Notify parent on mount with default value (only for non-booking orders)
  useEffect(() => {
    if (!isBooking) {
      onShippingChangeRef.current?.("free", 0, "Ambil di Toko", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch away from 'free' if it becomes restricted (Pre-Order / Booking)
  useEffect(() => {
    if (isBooking && shippingMethod === "free") {
      const firstCourier = calculatedOptions.find((opt) => opt.id !== "free");
      if (firstCourier) {
        setShippingMethod(firstCourier.id);
        onShippingChangeRef.current?.(
          firstCourier.id,
          firstCourier.price,
          firstCourier.label,
          firstCourier.service
        );
      }
    }
  }, [isBooking, calculatedOptions, shippingMethod]);

  const handleSelect = (option: ShippingOption) => {
    setShippingMethod(option.id);
    onShippingChangeRef.current?.(
      option.id,
      option.price,
      option.label,
      option.service
    );
    if (!option.services || option.services.length <= 1) {
      if (!defaultOpen) setIsOpen(false);
    }
  };

  const handleSelectServiceTier = (
    option: ShippingOption,
    svc: ShippingServiceOption
  ) => {
    setSelectedServiceByCourier((prev) => ({
      ...prev,
      [option.id]: svc.service,
    }));

    const nextOptions = calculatedOptions.map((item) => {
      if (item.id !== option.id) return item;
      return {
        ...item,
        price: svc.cost,
        estimasi: svc.etd,
        service: svc.service,
        subLabel: svc.service,
        description:
          svc.description || `Layanan ${svc.service} · Estimasi ${svc.etd}`,
      };
    });

    setCalculatedOptions(nextOptions);
    setShippingMethod(option.id);
    onShippingChangeRef.current?.(option.id, svc.cost, option.label, svc.service);
    if (!defaultOpen) setIsOpen(false);
  };

  const exactWeightKg = (totalWeight / 1000).toLocaleString("id-ID", {
    maximumFractionDigits: 2,
  });
  const billableKg = totalWeight > 0 ? Math.max(1, Math.ceil(totalWeight / 1000)) : 0;

  return (
    <div className="bg-white shadow-1 rounded-[10px] mt-7.5 overflow-hidden border border-gray-2">
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between py-5 px-4 sm:px-8.5 cursor-pointer hover:bg-gray-1 transition-all"
      >
        <div className="flex items-center gap-4 text-dark">
          <div className="w-10 h-10 bg-blue/10 rounded-full flex items-center justify-center text-blue shrink-0 shadow-sm border border-blue/5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-5l-4-4h-3a2 2 0 0 0-2 2v12" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" />
            </svg>
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[11px] font-black text-blue uppercase tracking-[0.15em] leading-none mb-1.5">Kurir Ekspedisi</span>
            <span className="font-medium text-[18px] sm:text-xl">Metode Pengiriman</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isLoading && (
            <div className="flex items-center gap-2 bg-blue/5 px-3 py-1.5 rounded-full border border-blue/10">
              <div className="w-3 h-3 border-2 border-blue/30 border-t-blue rounded-full animate-spin"></div>
              <span className="text-[10px] font-bold text-blue uppercase tracking-widest">Cek Ongkir...</span>
            </div>
          )}
          <span className={`transform transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </div>

      <div className={`grid transition-all duration-300 ease-in-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">
          <div className="p-6 pt-6 border-t border-gray-2 space-y-4">
            {/* Info Panel Berat & Tujuan */}
            {hasDestinationQuery && (
              <div className="bg-blue/5 p-4 rounded-xl border border-blue/10 space-y-3">
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-blue shadow-sm shrink-0">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-blue uppercase tracking-widest">Tujuan Pengiriman</p>
                      <p className="text-sm font-bold text-dark">
                        {resolvedRoute.destinationLabel ||
                          [destination?.kecamatan, destination?.kota, destination?.provinsi]
                            .filter(Boolean)
                            .join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-blue shadow-sm shrink-0">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-blue uppercase tracking-widest">Total Berat</p>
                      <p className="text-sm font-bold text-dark">
                        {billableKg} Kg{" "}
                        <span className="text-[10px] font-medium opacity-60">
                          ({exactWeightKg} Kg / {totalWeight.toLocaleString("id-ID")}g)
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {rateSource && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue/10 text-[11px]">
                    <span className="text-dark-4">
                      Asal: <strong className="text-dark">{resolvedRoute.originLabel || "Pesanggrahan, Jakarta Selatan 12250"}</strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${rateSource === "rajaongkir"
                          ? "bg-green/10 text-green"
                          : "bg-orange/10 text-orange"
                        }`}
                    >
                      {rateSource === "rajaongkir"
                        ? "Tarif Pengiriman"
                        : "Estimasi Tarif"}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3">
              {visibleOptions.map((option) => (
                <label key={option.id} htmlFor={option.id} className="flex cursor-pointer select-none items-center gap-4">
                  <div className="relative">
                    <input
                      type="radio"
                      name="shipping"
                      id={option.id}
                      className="sr-only"
                      checked={shippingMethod === option.id}
                      onChange={() => handleSelect(option)}
                    />
                    <div className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${shippingMethod === option.id ? "border-blue" : "border-gray-4"}`}>
                      {shippingMethod === option.id && <div className="h-2.5 w-2.5 rounded-full bg-blue"></div>}
                    </div>
                  </div>
                  <div className={`flex-1 rounded-xl border-2 p-5 transition-all ${shippingMethod === option.id ? "border-blue bg-blue/5" : "border-gray-2 bg-white"}`}>
                    <div className="flex items-center gap-4">
                      {option.logo ? (
                        <div className="flex flex-col gap-3 w-full">
                          <div className="flex items-start gap-4 flex-1">
                            <div className={`min-w-[72px] sm:min-w-[84px] h-10 px-2.5 ${option.logoColor} rounded flex items-center justify-center font-black tracking-tighter italic text-xs sm:text-sm shrink-0 uppercase whitespace-nowrap`}>
                              {option.logo}
                            </div>
                            <div className="flex-1 sm:border-l sm:border-gray-3 sm:pl-4">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="font-bold text-dark leading-tight">{option.label}</p>
                                    {rateSource === "rajaongkir" && option.source === "fallback" && (
                                      <span className="px-1.5 py-0.5 rounded bg-orange/10 text-orange text-[9px] font-bold uppercase leading-none whitespace-nowrap">
                                        Estimasi
                                      </span>
                                    )}
                                  </div>
                                  {option.subLabel && (
                                    <p className="text-xs font-bold text-blue leading-tight mt-0.5">
                                      {option.subLabel}
                                    </p>
                                  )}
                                </div>
                                <p className="font-bold text-dark text-lg sm:text-base leading-tight whitespace-nowrap">
                                  Rp{option.price.toLocaleString("id-ID")}
                                </p>
                              </div>
                              <p className="text-[13px] text-dark-4 mt-1 leading-normal max-w-[220px] sm:max-w-none">
                                {option.description}
                              </p>
                            </div>
                          </div>

                          {shippingMethod === option.id &&
                            option.services &&
                            option.services.length > 1 && (
                              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-blue/10">
                                {option.services.map((svc, svcIdx) => {
                                  const isActiveSvc = option.service === svc.service;
                                  return (
                                    <button
                                      key={`${option.id}-${svc.service}-${svcIdx}`}
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleSelectServiceTier(option, svc);
                                      }}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${isActiveSvc
                                          ? "bg-blue text-white border-blue"
                                          : "bg-white text-dark-4 border-gray-3 hover:border-blue/40 hover:text-dark"
                                        }`}
                                    >
                                      {svc.service} · Rp{svc.cost.toLocaleString("id-ID")} ({svc.etd})
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                        </div>
                      ) : (
                        <div className="flex items-start gap-4 w-full">
                          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue/10 text-blue rounded flex items-center justify-center shrink-0">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
                            </svg>
                          </div>
                          <div className="flex-1 sm:border-l sm:border-gray-3 sm:pl-4">
                            <div className="flex items-start justify-between">
                              <p className="font-bold text-dark leading-tight">{option.label}</p>
                              <p className="font-bold text-blue text-lg sm:text-base leading-tight">Gratis</p>
                            </div>
                            <p className="text-[13px] text-dark-4 mt-1 leading-normal max-w-[200px] sm:max-w-none">
                              {option.description}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShippingMethod;
