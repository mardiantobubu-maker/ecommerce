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
  "tiki",
  "pos",
  "anteraja",
  "wahana",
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

const DESTINATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam
const NEGATIVE_CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit
const RATE_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 jam
const RATE_LIMIT_COOLDOWN_MS = 10 * 60 * 1000; // 10 menit
const MAX_DESTINATION_CACHE_ENTRIES = 500;
const MAX_RATE_CACHE_ENTRIES = 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface RajaOngkirGlobalState {
  destinationSearchCache: Map<string, CacheEntry<RajaOngkirDestinationItem[]>>;
  resolvedDestinationCache: Map<
    string,
    CacheEntry<{ id: string; label: string } | null>
  >;
  shippingRateCache: Map<string, CacheEntry<ShippingCostCalculationResult>>;
  inFlightDestinationSearches: Map<
    string,
    Promise<{ items: RajaOngkirDestinationItem[]; rateLimited: boolean }>
  >;
  inFlightRateCalculations: Map<
    string,
    Promise<{
      rows: any[] | null;
      rateLimited: boolean;
    }>
  >;
  rateLimitUntil: number;
}

const globalForRajaOngkir = globalThis as typeof globalThis & {
  __rajaOngkirState?: RajaOngkirGlobalState;
  __rajaOngkirRateLimitUntil?: number;
};

function getRajaOngkirState(): RajaOngkirGlobalState {
  if (!globalForRajaOngkir.__rajaOngkirState) {
    globalForRajaOngkir.__rajaOngkirState = {
      destinationSearchCache: new Map(),
      resolvedDestinationCache: new Map(),
      shippingRateCache: new Map(),
      inFlightDestinationSearches: new Map(),
      inFlightRateCalculations: new Map(),
      rateLimitUntil: 0,
    };
  }
  return globalForRajaOngkir.__rajaOngkirState;
}

function getBoundedCache<T>(
  map: Map<string, CacheEntry<T>>,
  key: string
): { hit: true; value: T } | { hit: false } {
  const entry = map.get(key);
  if (!entry) return { hit: false };
  if (entry.expiresAt <= Date.now()) {
    map.delete(key);
    return { hit: false };
  }
  // Refresh insertion order (LRU-style)
  map.delete(key);
  map.set(key, entry);
  return { hit: true, value: entry.value };
}

function setBoundedCache<T>(
  map: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
  ttlMs: number,
  maxEntries: number
): void {
  if (map.has(key)) map.delete(key);
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

export function isRajaOngkirRateLimited(): boolean {
  const state = getRajaOngkirState();
  const sharedUntil = globalForRajaOngkir.__rajaOngkirRateLimitUntil || 0;
  return Math.max(state.rateLimitUntil, sharedUntil) > Date.now();
}

function markRajaOngkirRateLimited(): void {
  const until = Date.now() + RATE_LIMIT_COOLDOWN_MS;
  getRajaOngkirState().rateLimitUntil = until;
  globalForRajaOngkir.__rajaOngkirRateLimitUntil = until;
}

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
  wahana: {
    name: "Wahana",
    multiplier: 0.9,
    estimasi: "2-4 hari",
    defaultService: "Express",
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
  if (raw.includes("tiki")) return "tiki";
  if (raw.includes("anteraja") || raw.includes("anter aja")) return "anteraja";
  if (raw.includes("sicepat")) return "sicepat";
  if (raw.includes("wahana")) return "wahana";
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

async function searchRajaOngkirDestinationsDetailed(
  search: string,
  limit = 10,
  apiKey = process.env.RAJAONGKIR_API_KEY?.trim() || ""
): Promise<{ items: RajaOngkirDestinationItem[]; rateLimited: boolean }> {
  const cleanSearch = search.trim();
  if (!apiKey || !cleanSearch) return { items: [], rateLimited: false };

  const state = getRajaOngkirState();
  const cacheKey = `${cleanSearch.toLowerCase()}|${limit}`;
  const cached = getBoundedCache(state.destinationSearchCache, cacheKey);
  if (cached.hit) {
    return { items: cached.value, rateLimited: false };
  }

  if (isRajaOngkirRateLimited()) {
    return { items: [], rateLimited: true };
  }

  const existingInFlight = state.inFlightDestinationSearches.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const task = (async () => {
    const url = `${RAJAONGKIR_BASE_URL}/destination/domestic-destination?search=${encodeURIComponent(
      cleanSearch
    )}&limit=${limit}&offset=0`;

    try {
      const res = await fetch(url, {
        headers: { key: apiKey },
        cache: "no-store",
      });

      if (res.status === 429) {
        markRajaOngkirRateLimited();
        return { items: [], rateLimited: true };
      }

      if (!res.ok) {
        return { items: [], rateLimited: false };
      }

      const json = await res.json().catch(() => null);
      if (json?.meta?.code === 429) {
        markRajaOngkirRateLimited();
        return { items: [], rateLimited: true };
      }

      const items: RajaOngkirDestinationItem[] = Array.isArray(json?.data)
        ? json.data
        : [];
      setBoundedCache(
        state.destinationSearchCache,
        cacheKey,
        items,
        items.length > 0 ? DESTINATION_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS,
        MAX_DESTINATION_CACHE_ENTRIES
      );
      return { items, rateLimited: false };
    } finally {
      state.inFlightDestinationSearches.delete(cacheKey);
    }
  })();

  state.inFlightDestinationSearches.set(cacheKey, task);
  return task;
}

export async function searchRajaOngkirDestinations(
  search: string,
  limit = 10,
  apiKey = process.env.RAJAONGKIR_API_KEY?.trim() || ""
): Promise<RajaOngkirDestinationItem[]> {
  const { items } = await searchRajaOngkirDestinationsDetailed(
    search,
    limit,
    apiKey
  );
  return items;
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

async function resolveRajaOngkirDestinationDetailed(
  target: ShippingDestinationInput,
  apiKey: string
): Promise<{
  resolved: { id: string; label: string } | null;
  rateLimited: boolean;
}> {
  if (target.destinationId) {
    return {
      resolved: {
        id: String(target.destinationId),
        label:
          [target.kecamatan, target.kota, target.provinsi, target.kodePos]
            .filter(Boolean)
            .join(", ") || String(target.destinationId),
      },
      rateLimited: false,
    };
  }

  const state = getRajaOngkirState();
  const cacheKey = JSON.stringify({
    zip: String(target.kodePos || "").trim(),
    kel: normalizeRegionToken(target.kelurahan),
    kec: normalizeRegionToken(target.kecamatan),
    kota: normalizeRegionToken(target.kota),
    prov: normalizeRegionToken(target.provinsi),
  });

  const cached = getBoundedCache(state.resolvedDestinationCache, cacheKey);
  if (cached.hit) {
    return { resolved: cached.value, rateLimited: false };
  }

  if (isRajaOngkirRateLimited()) {
    return { resolved: null, rateLimited: true };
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
    const { items: candidates, rateLimited } =
      await searchRajaOngkirDestinationsDetailed(query, 15, apiKey);
    if (rateLimited) {
      return { resolved: null, rateLimited: true };
    }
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

    setBoundedCache(
      state.resolvedDestinationCache,
      cacheKey,
      resolved,
      DESTINATION_CACHE_TTL_MS,
      MAX_DESTINATION_CACHE_ENTRIES
    );
    return { resolved, rateLimited: false };
  }

  setBoundedCache(
    state.resolvedDestinationCache,
    cacheKey,
    null,
    NEGATIVE_CACHE_TTL_MS,
    MAX_DESTINATION_CACHE_ENTRIES
  );
  return { resolved: null, rateLimited: false };
}

export async function resolveRajaOngkirDestination(
  target: ShippingDestinationInput,
  apiKey: string
): Promise<{ id: string; label: string } | null> {
  const { resolved } = await resolveRajaOngkirDestinationDetailed(
    target,
    apiKey
  );
  return resolved;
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

  if (isRajaOngkirRateLimited()) {
    return {
      liveAvailable: false,
      source: "fallback",
      originId: process.env.RAJAONGKIR_ORIGIN_ID?.trim() || null,
      originLabel: DEFAULT_STORE_ORIGIN_LABEL,
      destinationId: params.destination.destinationId
        ? String(params.destination.destinationId)
        : null,
      destinationLabel: null,
      weight_grams: cleanWeightGrams,
      weight_kg: weightInKg,
      options: buildFallbackShippingOptions(
        params.destination,
        cleanWeightGrams,
        targetCouriers
      ),
      fallbackReason: "rate_limited",
    };
  }

  try {
    const [originResolved, destinationResult] = await Promise.all([
      resolveRajaOngkirOrigin(apiKey),
      resolveRajaOngkirDestinationDetailed(params.destination, apiKey),
    ]);
    const destinationResolved = destinationResult.resolved;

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
        fallbackReason: destinationResult.rateLimited
          ? "rate_limited"
          : "destination_not_found",
      };
    }

    const state = getRajaOngkirState();
    const sortedApiCouriers = [...apiCouriers].sort();
    const rateCacheKey = `${originResolved.id}|${destinationResolved.id}|${cleanWeightGrams}|${sortedApiCouriers.join(":")}`;
    const cachedRate = getBoundedCache(state.shippingRateCache, rateCacheKey);
    if (cachedRate.hit) {
      return cachedRate.value;
    }

    if (isRajaOngkirRateLimited()) {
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
        fallbackReason: "rate_limited",
      };
    }

    let ratePromise = state.inFlightRateCalculations.get(rateCacheKey);
    if (!ratePromise) {
      ratePromise = (async () => {
        const body = new URLSearchParams({
          origin: originResolved.id,
          destination: destinationResolved.id,
          weight: String(cleanWeightGrams),
          courier: sortedApiCouriers.join(":"),
        });

        try {
          const response = await fetch(
            `${RAJAONGKIR_BASE_URL}/calculate/domestic-cost`,
            {
              method: "POST",
              headers: {
                key: apiKey,
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: body.toString(),
              cache: "no-store",
            }
          );

          if (response.status === 429) {
            markRajaOngkirRateLimited();
            return { rows: null, rateLimited: true };
          }

          const json = await response.json().catch(() => null);
          if (json?.meta?.code === 429) {
            markRajaOngkirRateLimited();
            return { rows: null, rateLimited: true };
          }

          if (!response.ok || !Array.isArray(json?.data)) {
            return { rows: null, rateLimited: false };
          }

          return { rows: json.data, rateLimited: false };
        } finally {
          state.inFlightRateCalculations.delete(rateCacheKey);
        }
      })();
      state.inFlightRateCalculations.set(rateCacheKey, ratePromise);
    }

    const { rows, rateLimited } = await ratePromise;

    if (!rows || rows.length === 0) {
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
        fallbackReason: rateLimited ? "rate_limited" : "api_error",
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

    const result: ShippingCostCalculationResult = {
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

    if (hasLiveCourier) {
      setBoundedCache(
        state.shippingRateCache,
        rateCacheKey,
        result,
        RATE_CACHE_TTL_MS,
        MAX_RATE_CACHE_ENTRIES
      );
    }

    return result;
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
