const RAJAONGKIR_BASE_URL = "https://rajaongkir.komerce.id/api/v1";

export const DEFAULT_STORE_ORIGIN_SEARCH =
  process.env.RAJAONGKIR_ORIGIN_SEARCH?.trim() ||
  "Pesanggrahan Jakarta Selatan 12250";

export const DEFAULT_STORE_ORIGIN_LABEL =
  "Pesanggrahan, Jakarta Selatan, DKI Jakarta 12250";

export interface RajaOngkirDestinationItem {
  id: number;
  label: string;
  province_name: string;
  city_name: string;
  district_name: string;
  subdistrict_name: string;
  zip_code: string;
}

export interface ShippingDestinationInput {
  destinationId?: number | string | null;
  kelurahan?: string;
  kecamatan?: string;
  kota?: string;
  provinsi?: string;
  kodePos?: string;
}

export interface ShippingServiceOption {
  courierCode: string;
  courierName: string;
  service: string;
  description: string;
  cost: number;
  etd: string;
}

export const DEFAULT_SHIPPING_COURIERS = [
  "jne",
  "jnt",
  "ninja",
  "tiki",
  "pos",
  "anteraja",
  "sap",
  "lion",
  "wahana",
  "first",
  "spx",
] as const;

export const RAJAONGKIR_VALID_COURIERS = new Set([
  "jne",
  "sicepat",
  "ide",
  "sap",
  "jnt",
  "ninja",
  "tiki",
  "lion",
  "anteraja",
  "pos",
  "ncs",
  "rex",
  "rpx",
  "sentral",
  "star",
  "wahana",
  "spx",
]);

export interface CourierRateSummary {
  courier: string;
  courierName: string;
  cost: number;
  estimasi: string;
  service: string;
  description: string;
  services: ShippingServiceOption[];
  source?: "rajaongkir" | "fallback";
}

export interface ShippingCostCalculationResult {
  liveAvailable: boolean;
  source: "rajaongkir" | "fallback";
  originId: string | null;
  originLabel: string;
  destinationId: string | null;
  destinationLabel: string | null;
  weight_grams: number;
  weight_kg: number;
  options: Record<string, CourierRateSummary>;
  fallbackReason?: string;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const destinationCache = new Map<
  string,
  { id: string; label: string; expiresAt: number }
>();

const PROVINCE_RATES: Record<string, number> = {
  "dki jakarta": 9000,
  jakarta: 9000,
  "jawa barat": 11000,
  banten: 11000,
  "jawa tengah": 18000,
  "di yogyakarta": 18000,
  "diy yogyakarta": 18000,
  yogyakarta: 18000,
  "jawa timur": 22000,
  bali: 25000,
  lampung: 25000,
  "sumatera selatan": 30000,
  "sumatera utara": 45000,
  "sumatera barat": 40000,
  riau: 40000,
  jambi: 35000,
  bengkulu: 35000,
  "kepulauan riau": 45000,
  "kepulauan bangka belitung": 38000,
  "bangka belitung": 38000,
  aceh: 50000,
  "kalimantan barat": 50000,
  "kalimantan tengah": 55000,
  "kalimantan selatan": 50000,
  "kalimantan timur": 60000,
  "kalimantan utara": 65000,
  "sulawesi utara": 65000,
  "sulawesi tengah": 65000,
  "sulawesi selatan": 55000,
  "sulawesi tenggara": 65000,
  gorontalo: 70000,
  "sulawesi barat": 65000,
  "nusa tenggara barat": 50000,
  "nusa tenggara timur": 75000,
  maluku: 80000,
  "maluku utara": 85000,
  papua: 95000,
  "papua barat": 95000,
  "papua selatan": 100000,
  "papua tengah": 100000,
  "papua pegunungan": 110000,
};

const COURIER_META: Record<
  string,
  { name: string; multiplier: number; estimasi: string; defaultService: string }
> = {
  jne: {
    name: "Jalur Nugraha Ekakurir (JNE)",
    multiplier: 1.1,
    estimasi: "2-3 hari",
    defaultService: "REG",
  },
  jnt: {
    name: "J&T Express",
    multiplier: 1.0,
    estimasi: "1-3 hari",
    defaultService: "EZ",
  },
  ninja: {
    name: "Ninja Xpress",
    multiplier: 1.0,
    estimasi: "2-4 hari",
    defaultService: "REG",
  },
  tiki: {
    name: "Citra Van Titipan Kilat (TIKI)",
    multiplier: 1.05,
    estimasi: "2-4 hari",
    defaultService: "REG",
  },
  pos: {
    name: "POS Indonesia",
    multiplier: 0.95,
    estimasi: "2-4 hari",
    defaultService: "Pos Reguler",
  },
  anteraja: {
    name: "Anteraja",
    multiplier: 0.95,
    estimasi: "2-5 hari",
    defaultService: "REG",
  },
  sap: {
    name: "SAP Express",
    multiplier: 1.0,
    estimasi: "2-4 hari",
    defaultService: "UDRREG",
  },
  lion: {
    name: "Lion Parcel",
    multiplier: 1.0,
    estimasi: "2-5 hari",
    defaultService: "REGPACK",
  },
  wahana: {
    name: "Wahana",
    multiplier: 0.9,
    estimasi: "2-4 hari",
    defaultService: "Express",
  },
  first: {
    name: "First Logistics",
    multiplier: 1.0,
    estimasi: "2-5 hari",
    defaultService: "REG",
  },
  spx: {
    name: "SPX Express",
    multiplier: 0.92,
    estimasi: "2-4 hari",
    defaultService: "SPX Standard",
  },
  sicepat: {
    name: "SiCepat Express",
    multiplier: 1.05,
    estimasi: "2-3 hari",
    defaultService: "REG",
  },
};

export function normalizeRajaOngkirCourierCode(courier?: string | null): string {
  const raw = String(courier || "")
    .trim()
    .toLowerCase();
  if (!raw) return "";
  if (raw === "free") return "free";
  if (raw.includes("jne")) return "jne";
  if (raw.includes("j&t") || raw.includes("jnt") || raw.includes("jet")) {
    return "jnt";
  }
  if (raw.includes("ninja")) return "ninja";
  if (raw.includes("tiki")) return "tiki";
  if (raw.includes("anteraja") || raw.includes("anter aja")) return "anteraja";
  if (raw.includes("sicepat")) return "sicepat";
  if (raw.includes("satria antaran") || /\bsapx?\b/.test(raw)) return "sap";
  if (raw.includes("lion")) return "lion";
  if (raw.includes("wahana")) return "wahana";
  if (raw.includes("firstlogistic") || /\bfirst\b/.test(raw)) return "first";
  if (raw.includes("shopee") || /\bspx\b/.test(raw)) return "spx";
  if (raw.includes("kantorpos") || /\bpos\b/.test(raw)) return "pos";
  return raw.replace(/[^a-z0-9]/g, "");
}

function normalizeRegionToken(value?: string | null): string {
  return String(value || "")
    .toLowerCase()
    .replace(/\b(kota|kabupaten|kab\.|administrasi|adm\.|kecamatan|kec\.|kelurahan|kel\.|desa|provinsi|prov\.)\b/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatEtdText(etd?: string | null, fallback = "2-4 hari"): string {
  const clean = String(etd || "").trim();
  if (!clean || /^(-+|n\/?a)$/i.test(clean)) return fallback;
  if (/hari/i.test(clean)) return clean;
  if (/days?/i.test(clean)) {
    return clean.replace(/days?/gi, " hari").replace(/\s+/g, " ").trim();
  }
  if (/jam/i.test(clean)) return clean;
  return `${clean} hari`;
}

function formatServiceDescription(
  rawDesc: unknown,
  service: string,
  etd: string
): string {
  const clean = String(rawDesc || "").trim();
  if (!clean || /^[a-z0-9]{1,3}$/i.test(clean)) {
    return `Layanan ${service} · Estimasi ${etd}`;
  }
  return clean;
}

export async function searchRajaOngkirDestinations(
  search: string,
  limit = 10,
  apiKey = process.env.RAJAONGKIR_API_KEY?.trim() || ""
): Promise<RajaOngkirDestinationItem[]> {
  const cleanSearch = search.trim();
  if (!apiKey || !cleanSearch) return [];

  const url = `${RAJAONGKIR_BASE_URL}/destination/domestic-destination?search=${encodeURIComponent(
    cleanSearch
  )}&limit=${limit}&offset=0`;

  const res = await fetch(url, {
    headers: { key: apiKey },
    cache: "no-store",
  });
  if (!res.ok) return [];

  const json = await res.json().catch(() => null);
  return Array.isArray(json?.data) ? json.data : [];
}

function scoreDestinationCandidate(
  candidate: RajaOngkirDestinationItem,
  target: ShippingDestinationInput
): number {
  let score = 0;
  const targetZip = String(target.kodePos || "").trim();
  const candZip = String(candidate.zip_code || "").trim();
  if (targetZip && candZip && targetZip === candZip) score += 50;

  const targetKel = normalizeRegionToken(target.kelurahan);
  const candKel = normalizeRegionToken(candidate.subdistrict_name);
  if (targetKel && candKel) {
    if (candKel === targetKel) score += 35;
    else if (candKel.includes(targetKel) || targetKel.includes(candKel)) score += 20;
  }

  const targetKec = normalizeRegionToken(target.kecamatan);
  const candKec = normalizeRegionToken(candidate.district_name);
  if (targetKec && candKec) {
    if (candKec === targetKec) score += 30;
    else if (candKec.includes(targetKec) || targetKec.includes(candKec)) score += 18;
  }

  const targetKota = normalizeRegionToken(target.kota);
  const candKota = normalizeRegionToken(candidate.city_name);
  if (targetKota && candKota) {
    if (candKota === targetKota) score += 25;
    else if (candKota.includes(targetKota) || targetKota.includes(candKota)) score += 15;
  }

  const targetProv = normalizeRegionToken(target.provinsi);
  const candProv = normalizeRegionToken(candidate.province_name);
  if (targetProv && candProv) {
    if (candProv === targetProv) score += 15;
    else if (candProv.includes(targetProv) || targetProv.includes(candProv)) score += 8;
  }

  return score;
}

export async function resolveRajaOngkirDestination(
  target: ShippingDestinationInput,
  apiKey: string
): Promise<{ id: string; label: string } | null> {
  if (target.destinationId) {
    return {
      id: String(target.destinationId),
      label:
        [target.kecamatan, target.kota, target.provinsi, target.kodePos]
          .filter(Boolean)
          .join(", ") || String(target.destinationId),
    };
  }

  const cacheKey = JSON.stringify({
    zip: String(target.kodePos || "").trim(),
    kel: normalizeRegionToken(target.kelurahan),
    kec: normalizeRegionToken(target.kecamatan),
    kota: normalizeRegionToken(target.kota),
    prov: normalizeRegionToken(target.provinsi),
  });

  const cached = destinationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { id: cached.id, label: cached.label };
  }

  const cleanZip = String(target.kodePos || "").trim();
  const cleanKota = normalizeRegionToken(target.kota);
  const cleanKec = normalizeRegionToken(target.kecamatan);
  const cleanKel = normalizeRegionToken(target.kelurahan);

  const searchQueries = Array.from(
    new Set(
      [
        /^\d{5}$/.test(cleanZip) ? cleanZip : "",
        [cleanKec, cleanKota].filter(Boolean).join(" "),
        [cleanKel, cleanKota].filter(Boolean).join(" "),
        cleanKota,
        cleanKec,
      ].filter((q) => q.trim().length >= 3)
    )
  );

  for (const query of searchQueries) {
    const candidates = await searchRajaOngkirDestinations(query, 15, apiKey);
    if (candidates.length === 0) continue;

    let best = candidates[0];
    let bestScore = scoreDestinationCandidate(best, target);

    for (let i = 1; i < candidates.length; i += 1) {
      const candidate = candidates[i];
      const score = scoreDestinationCandidate(candidate, target);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }

    const resolved = {
      id: String(best.id),
      label:
        best.label ||
        [
          best.subdistrict_name,
          best.district_name,
          best.city_name,
          best.zip_code,
        ]
          .filter(Boolean)
          .join(", "),
    };

    destinationCache.set(cacheKey, {
      ...resolved,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return resolved;
  }

  return null;
}

export async function resolveRajaOngkirOrigin(
  apiKey: string
): Promise<{ id: string; label: string } | null> {
  const explicitOriginId = process.env.RAJAONGKIR_ORIGIN_ID?.trim();
  if (explicitOriginId) {
    return {
      id: explicitOriginId,
      label: DEFAULT_STORE_ORIGIN_LABEL,
    };
  }

  return resolveRajaOngkirDestination(
    {
      kelurahan: "Ulujami",
      kecamatan: "Pesanggrahan",
      kota: "Jakarta Selatan",
      provinsi: "DKI Jakarta",
      kodePos: "12250",
    },
    apiKey
  );
}

function selectPreferredService(
  services: ShippingServiceOption[],
  weightGrams: number
): ShippingServiceOption | null {
  if (services.length === 0) return null;

  const sorted = [...services].sort((a, b) => a.cost - b.cost);
  const isHeavyWholesale = weightGrams >= 10000;
  if (isHeavyWholesale) {
    // For heavy wholesale orders (>= 10 Kg), prefer the cheapest valid option (includes Cargo/Trucking like JTR/BIGPACK if available)
    return sorted[0];
  }

  const isSpecialOrCargo = (svc: ShippingServiceOption) =>
    /(cargo|kargo|trucking|\bjtr\b|\bdrgreg\b|\bbigpack\b|\bbig\b|\bmic\b|\bice\b|\bdok\b|dangerous|valuable)/i.test(
      `${svc.service} ${svc.description}`
    );
  const nonCargo = sorted.filter((svc) => !isSpecialOrCargo(svc));
  const pool = nonCargo.length > 0 ? nonCargo : sorted;

  const regularTokens = [
    "REG",
    "EZ",
    "REGULER",
    "REGULAR",
    "CTC",
    "STANDARD",
    "EXPRESS",
    "SIUNT",
    "BEST",
  ];
  const regularMatch = pool.find((svc) => {
    const label = `${svc.service} ${svc.description}`.toUpperCase();
    return regularTokens.some((tok) => label.includes(tok));
  });
  if (regularMatch) return regularMatch;

  return pool[0];
}

export function buildFallbackShippingOptions(
  destination: ShippingDestinationInput,
  weightGrams: number,
  courierCodes: string[]
): Record<string, CourierRateSummary> {
  const weightInKg = weightGrams > 0 ? Math.max(1, Math.ceil(weightGrams / 1000)) : 0;
  const normalizedProv = normalizeRegionToken(destination.provinsi);
  const baseRate = PROVINCE_RATES[normalizedProv] ?? 45000;
  const isCargo = weightInKg > 30;

  const options: Record<string, CourierRateSummary> = {};
  for (const rawCode of courierCodes) {
    const code = normalizeRajaOngkirCourierCode(rawCode);
    if (!code || code === "free") continue;

    const meta = COURIER_META[code] || {
      name: code.toUpperCase(),
      multiplier: 1,
      estimasi: "2-4 hari",
      defaultService: "REG",
    };

    const cost =
      weightInKg > 0
        ? Math.round(baseRate * meta.multiplier * weightInKg)
        : 0;
    const serviceName = isCargo ? "KARGO" : meta.defaultService;
    const description = isCargo
      ? `Estimasi Layanan Cargo ${code.toUpperCase()}`
      : `Estimasi ${meta.estimasi} kerja.`;

    options[code] = {
      courier: code,
      courierName: meta.name,
      cost,
      estimasi: meta.estimasi,
      service: serviceName,
      description,
      source: "fallback",
      services: [
        {
          courierCode: code,
          courierName: meta.name,
          service: serviceName,
          description,
          cost,
          etd: meta.estimasi,
        },
      ],
    };
  }

  return options;
}

export async function calculateDomesticShippingCosts(params: {
  destination: ShippingDestinationInput;
  weightGrams: number;
  couriers: string[];
}): Promise<ShippingCostCalculationResult> {
  const normalizedCouriers = Array.from(
    new Set(
      params.couriers
        .map((c) => normalizeRajaOngkirCourierCode(c))
        .filter((c) => c && c !== "free")
    )
  );
  const targetCouriers =
    normalizedCouriers.length > 0
      ? normalizedCouriers
      : [...DEFAULT_SHIPPING_COURIERS];
  const apiCouriers = targetCouriers.filter((code) =>
    RAJAONGKIR_VALID_COURIERS.has(code)
  );

  const cleanWeightGrams = Math.max(0, Math.round(Number(params.weightGrams || 0)));
  const weightInKg =
    cleanWeightGrams > 0 ? Math.max(1, Math.ceil(cleanWeightGrams / 1000)) : 0;

  if (cleanWeightGrams <= 0) {
    return {
      liveAvailable: false,
      source: "fallback",
      originId: null,
      originLabel: DEFAULT_STORE_ORIGIN_LABEL,
      destinationId: null,
      destinationLabel: null,
      weight_grams: 0,
      weight_kg: 0,
      options: buildFallbackShippingOptions(params.destination, 0, targetCouriers),
      fallbackReason: "zero_weight",
    };
  }

  const apiKey = process.env.RAJAONGKIR_API_KEY?.trim() || "";
  if (!apiKey) {
    return {
      liveAvailable: false,
      source: "fallback",
      originId: null,
      originLabel: DEFAULT_STORE_ORIGIN_LABEL,
      destinationId: null,
      destinationLabel: null,
      weight_grams: cleanWeightGrams,
      weight_kg: weightInKg,
      options: buildFallbackShippingOptions(
        params.destination,
        cleanWeightGrams,
        targetCouriers
      ),
      fallbackReason: "missing_api_key",
    };
  }

  if (apiCouriers.length === 0) {
    return {
      liveAvailable: false,
      source: "fallback",
      originId: null,
      originLabel: DEFAULT_STORE_ORIGIN_LABEL,
      destinationId: null,
      destinationLabel: null,
      weight_grams: cleanWeightGrams,
      weight_kg: weightInKg,
      options: buildFallbackShippingOptions(
        params.destination,
        cleanWeightGrams,
        targetCouriers
      ),
      fallbackReason: "unsupported_courier",
    };
  }

  try {
    const [originResolved, destinationResolved] = await Promise.all([
      resolveRajaOngkirOrigin(apiKey),
      resolveRajaOngkirDestination(params.destination, apiKey),
    ]);

    if (!originResolved || !destinationResolved) {
      return {
        liveAvailable: false,
        source: "fallback",
        originId: originResolved?.id || null,
        originLabel: originResolved?.label || DEFAULT_STORE_ORIGIN_LABEL,
        destinationId: destinationResolved?.id || null,
        destinationLabel: destinationResolved?.label || null,
        weight_grams: cleanWeightGrams,
        weight_kg: weightInKg,
        options: buildFallbackShippingOptions(
          params.destination,
          cleanWeightGrams,
          targetCouriers
        ),
        fallbackReason: "destination_not_found",
      };
    }

    const body = new URLSearchParams({
      origin: originResolved.id,
      destination: destinationResolved.id,
      weight: String(cleanWeightGrams),
      courier: apiCouriers.join(":"),
    });

    const response = await fetch(`${RAJAONGKIR_BASE_URL}/calculate/domestic-cost`, {
      method: "POST",
      headers: {
        key: apiKey,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
    });

    const json = await response.json().catch(() => null);
    const rows = Array.isArray(json?.data) ? json.data : [];

    if (!response.ok || rows.length === 0) {
      return {
        liveAvailable: false,
        source: "fallback",
        originId: originResolved.id,
        originLabel: originResolved.label,
        destinationId: destinationResolved.id,
        destinationLabel: destinationResolved.label,
        weight_grams: cleanWeightGrams,
        weight_kg: weightInKg,
        options: buildFallbackShippingOptions(
          params.destination,
          cleanWeightGrams,
          targetCouriers
        ),
        fallbackReason: "api_error",
      };
    }

    const grouped = new Map<string, ShippingServiceOption[]>();
    for (const row of rows) {
      const code = normalizeRajaOngkirCourierCode(row?.code);
      const cost = Math.round(Number(row?.cost || 0));
      if (!code || !Number.isFinite(cost) || cost <= 0) continue;

      const serviceName = String(row?.service || "REG");
      const etd = formatEtdText(row?.etd, COURIER_META[code]?.estimasi || "2-4 hari");
      const list = grouped.get(code) || [];
      list.push({
        courierCode: code,
        courierName: String(row?.name || COURIER_META[code]?.name || code.toUpperCase()),
        service: serviceName,
        description: formatServiceDescription(row?.description, serviceName, etd),
        cost,
        etd,
      });
      grouped.set(code, list);
    }

    const fallbackOptions = buildFallbackShippingOptions(
      params.destination,
      cleanWeightGrams,
      targetCouriers
    );

    const options: Record<string, CourierRateSummary> = {};
    let hasLiveCourier = false;

    for (const code of targetCouriers) {
      const services = grouped.get(code) || [];
      if (services.length > 0) {
        hasLiveCourier = true;
        const sortedServices = [...services].sort((a, b) => a.cost - b.cost);
        const preferred = selectPreferredService(sortedServices, cleanWeightGrams) || sortedServices[0];
        options[code] = {
          courier: code,
          courierName: preferred.courierName,
          cost: preferred.cost,
          estimasi: preferred.etd,
          service: preferred.service,
          description:
            preferred.description ||
            `Layanan ${preferred.service} · Estimasi ${preferred.etd}`,
          services: sortedServices,
          source: "rajaongkir",
        };
      } else if (fallbackOptions[code]) {
        options[code] = fallbackOptions[code];
      }
    }

    return {
      liveAvailable: hasLiveCourier,
      source: hasLiveCourier ? "rajaongkir" : "fallback",
      originId: originResolved.id,
      originLabel: originResolved.label,
      destinationId: destinationResolved.id,
      destinationLabel: destinationResolved.label,
      weight_grams: cleanWeightGrams,
      weight_kg: weightInKg,
      options,
      ...(hasLiveCourier ? {} : { fallbackReason: "api_error" }),
    };
  } catch (err) {
    console.warn("RajaOngkir cost calculation fallback:", err);
    return {
      liveAvailable: false,
      source: "fallback",
      originId: null,
      originLabel: DEFAULT_STORE_ORIGIN_LABEL,
      destinationId: null,
      destinationLabel: null,
      weight_grams: cleanWeightGrams,
      weight_kg: weightInKg,
      options: buildFallbackShippingOptions(
        params.destination,
        cleanWeightGrams,
        targetCouriers
      ),
      fallbackReason: "api_error",
    };
  }
}
