export const COURIER_OPTIONS = [
  "JNE",
  "J&T",
  "Ninja Xpress",
  "TIKI",
  "Pos Indonesia",
  "AnterAja",
  "SAP Express",
  "Lion Parcel",
  "Wahana",
  "First Logistics",
  "SPX Express",
] as const;

const RAJAONGKIR_TRACKING_COURIERS = new Set([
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

const COURIER_BADGE_CLASSES: Record<string, string> = {
  jne: "bg-[#00529C]/5 text-[#00529C] border-[#00529C]/30",
  jnt: "bg-[#ED1C24]/5 text-[#ED1C24] border-[#ED1C24]/30",
  ninja: "bg-[#C2002F]/5 text-[#C2002F] border-[#C2002F]/30",
  tiki: "bg-[#0F4C81]/5 text-[#0F4C81] border-[#0F4C81]/30",
  pos: "bg-[#F26522]/5 text-[#F26522] border-[#F26522]/30",
  anteraja: "bg-[#E91E63]/5 text-[#E91E63] border-[#E91E63]/30",
  sap: "bg-[#0284C7]/5 text-[#0284C7] border-[#0284C7]/30",
  lion: "bg-[#B91C1C]/5 text-[#B91C1C] border-[#B91C1C]/30",
  wahana: "bg-[#0B5394]/5 text-[#0B5394] border-[#0B5394]/30",
  first: "bg-[#00796B]/5 text-[#00796B] border-[#00796B]/30",
  spx: "bg-[#EE4D2D]/5 text-[#EE4D2D] border-[#EE4D2D]/30",
  sicepat: "bg-[#F15A24]/5 text-[#F15A24] border-[#F15A24]/30",
};

export function getCourierBadgeClasses(courier?: string | null): string {
  const code = normalizeCourierCode(courier);
  return (
    COURIER_BADGE_CLASSES[code] ||
    "bg-blue/5 text-blue-dark border-blue/20"
  );
}

export interface TrackingHistoryItem {
  date: string;
  desc: string;
  location?: string;
}

export type CourierVerificationStatus =
  | "verified"
  | "not_found"
  | "missing_courier"
  | "no_api_key"
  | "provider_error";

export interface TrackingFormatValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export interface CourierTrackingResult {
  liveAvailable: boolean;
  verificationStatus?: CourierVerificationStatus;
  provider: "binderbyte" | "biteship" | "rajaongkir" | "link";
  courier: string;
  courierCode: string;
  awb: string;
  status: string | null;
  service: string | null;
  origin: string | null;
  destination: string | null;
  shipper: string | null;
  receiver: string | null;
  history: TrackingHistoryItem[];
  officialUrl: string;
  cekResiUrl: string;
  message?: string;
}

export function validateTrackingNumberFormat(
  awb: string
): TrackingFormatValidationResult {
  const normalized = String(awb || "")
    .trim()
    .toUpperCase();

  if (!normalized) {
    return {
      valid: false,
      normalized,
      error: "Nomor resi wajib diisi.",
    };
  }

  if (/\s/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Nomor resi tidak boleh mengandung spasi.",
    };
  }

  if (!/^[A-Z0-9-]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        "Nomor resi hanya boleh berisi huruf, angka, atau tanda hubung (-).",
    };
  }

  const compact = normalized.replace(/-/g, "");

  if (compact.length < 8 || compact.length > 30) {
    return {
      valid: false,
      normalized,
      error: "Nomor resi harus terdiri dari 8 hingga 30 karakter.",
    };
  }

  const digitCount = (compact.match(/\d/g) || []).length;
  if (digitCount < 6) {
    return {
      valid: false,
      normalized,
      error:
        "Nomor resi tidak valid. Gunakan nomor resi asli dari kurir (minimal 6 angka).",
    };
  }

  if (new Set(compact).size <= 2) {
    return {
      valid: false,
      normalized,
      error: "Nomor resi tidak valid. Pastikan nomor resi sesuai struk kurir.",
    };
  }

  return { valid: true, normalized };
}

export function normalizeCourierCode(courier?: string | null): string {
  const raw = String(courier || "")
    .trim()
    .toLowerCase();
  if (!raw) return "";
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

export function getCekResiUrl(awb: string): string {
  return `https://cekresi.com/?noresi=${encodeURIComponent(awb.trim())}`;
}

export function getCourierTrackingUrl(
  courier: string | null | undefined,
  awb: string
): string {
  const cleanAwb = awb.trim();
  const encodedAwb = encodeURIComponent(cleanAwb);
  const code = normalizeCourierCode(courier);

  switch (code) {
    case "jne":
      return `https://www.jne.co.id/id/tracking/track/${encodedAwb}`;
    case "jnt":
      return `https://www.jet.co.id/track/${encodedAwb}`;
    case "ninja":
      return "https://www.ninjaxpress.co/id-id/tracking";
    case "tiki":
      return "https://tiki.id/id/track";
    case "pos":
      return `https://www.posindonesia.co.id/id/tracking/${encodedAwb}`;
    case "anteraja":
      return `https://anteraja.id/tracking?awb=${encodedAwb}`;
    case "sap":
      return "https://www.sapx.id/";
    case "lion":
      return "https://lionparcel.com/track/stt";
    case "wahana":
      return "https://www.wahana.com/";
    case "first":
      return "https://www.firstlogistics.co.id/";
    case "spx":
      return "https://spx.co.id/";
    case "sicepat":
      return `https://www.sicepat.com/check-resi?resi=${encodedAwb}`;
    default:
      return getCekResiUrl(cleanAwb);
  }
}

type ProviderOutcome =
  | { kind: "found"; data: Partial<CourierTrackingResult> }
  | { kind: "not_found" }
  | { kind: "error" };

async function trackViaBinderbyte(
  courierCode: string,
  awb: string,
  apiKey: string
): Promise<ProviderOutcome> {
  if (!courierCode) return { kind: "error" };
  const url = `https://api.binderbyte.com/v1/track?api_key=${encodeURIComponent(
    apiKey
  )}&courier=${encodeURIComponent(courierCode)}&awb=${encodeURIComponent(awb)}`;

  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json().catch(() => null);
  if (res.ok && json?.status === 200 && json?.data) {
    const summary = json.data.summary || {};
    const detail = json.data.detail || {};
    const historyRaw = Array.isArray(json.data.history) ? json.data.history : [];

    return {
      kind: "found",
      data: {
        liveAvailable: true,
        provider: "binderbyte",
        status: summary.status || null,
        service: summary.service || null,
        origin: detail.origin || null,
        destination: detail.destination || null,
        shipper: detail.shipper || null,
        receiver: detail.receiver || null,
        history: historyRaw.map((h: any) => ({
          date: h.date || "",
          desc: h.desc || "",
          location: h.location || "",
        })),
      },
    };
  }

  if (
    res.status === 400 ||
    res.status === 404 ||
    json?.status === 400 ||
    json?.status === 404
  ) {
    return { kind: "not_found" };
  }

  return { kind: "error" };
}

async function trackViaBiteship(
  courierCode: string,
  awb: string,
  apiKey: string
): Promise<ProviderOutcome> {
  if (!courierCode) return { kind: "error" };
  const url = `https://api.biteship.com/v1/trackings/${encodeURIComponent(
    awb
  )}/couriers/${encodeURIComponent(courierCode)}`;

  const res = await fetch(url, {
    headers: { Authorization: apiKey },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (res.ok && json?.success) {
    const historyRaw = Array.isArray(json.history) ? json.history : [];
    return {
      kind: "found",
      data: {
        liveAvailable: true,
        provider: "biteship",
        status: json.status || null,
        service: json.courier?.company || null,
        origin: json.origin?.address || null,
        destination: json.destination?.address || null,
        shipper: json.origin?.contact_name || null,
        receiver: json.destination?.contact_name || null,
        history: historyRaw.map((h: any) => ({
          date: h.updated_at || "",
          desc: h.note || h.status || "",
          location: "",
        })),
      },
    };
  }

  if (res.status === 400 || res.status === 404) {
    return { kind: "not_found" };
  }

  return { kind: "error" };
}

async function trackViaRajaOngkir(
  courierCode: string,
  awb: string,
  apiKey: string,
  lastPhoneNumber?: string
): Promise<ProviderOutcome> {
  if (!courierCode || !RAJAONGKIR_TRACKING_COURIERS.has(courierCode)) {
    return { kind: "error" };
  }
  const phoneDigits = String(lastPhoneNumber || "").replace(/\D/g, "");
  const last5Digits = phoneDigits.length >= 5 ? phoneDigits.slice(-5) : "";
  const query = new URLSearchParams({
    awb,
    courier: courierCode,
  });
  if (last5Digits) {
    query.set("last_phone_number", last5Digits);
  }
  const url = `https://rajaongkir.komerce.id/api/v1/track/waybill?${query.toString()}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { key: apiKey },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (res.ok && json?.data) {
    const summary = json.data.summary || {};
    const details = json.data.details || {};
    const manifestRaw = Array.isArray(json.data.manifest)
      ? json.data.manifest
      : [];

    return {
      kind: "found",
      data: {
        liveAvailable: true,
        provider: "rajaongkir",
        status:
          json.data.delivery_status?.status ||
          summary.status ||
          null,
        service: summary.service_code || null,
        origin: details.origin || null,
        destination: details.destination || null,
        shipper: details.shippper_name || details.shipper_name || null,
        receiver: details.receiver_name || null,
        history: manifestRaw.map((m: any) => ({
          date: [m.manifest_date, m.manifest_time].filter(Boolean).join(" "),
          desc: m.manifest_description || "",
          location: m.city_name || "",
        })),
      },
    };
  }

  if (
    res.status === 400 ||
    res.status === 404 ||
    json?.meta?.code === 400 ||
    json?.meta?.code === 404
  ) {
    return { kind: "not_found" };
  }

  return { kind: "error" };
}

export async function trackWaybill(
  courier: string | null | undefined,
  awb: string,
  options?: { lastPhoneNumber?: string }
): Promise<CourierTrackingResult> {
  const cleanAwb = awb.trim();
  const cleanCourier = String(courier || "").trim();
  const courierCode = normalizeCourierCode(cleanCourier);
  const officialUrl = getCourierTrackingUrl(cleanCourier, cleanAwb);
  const cekResiUrl = getCekResiUrl(cleanAwb);

  const base: CourierTrackingResult = {
    liveAvailable: false,
    provider: "link",
    courier: cleanCourier || courierCode.toUpperCase() || "Kurir",
    courierCode,
    awb: cleanAwb,
    status: null,
    service: null,
    origin: null,
    destination: null,
    shipper: null,
    receiver: null,
    history: [],
    officialUrl,
    cekResiUrl,
  };

  const binderbyteKey = process.env.BINDERBYTE_API_KEY?.trim();
  const biteshipKey = process.env.BITESHIP_API_KEY?.trim();
  const rajaongkirKey = process.env.RAJAONGKIR_API_KEY?.trim();
  const hasAnyKey = Boolean(binderbyteKey || biteshipKey || rajaongkirKey);

  if (!hasAnyKey) {
    return {
      ...base,
      verificationStatus: "no_api_key",
      message:
        "Tracking otomatis RajaOngkir (Komerce) belum aktif. Tambahkan RAJAONGKIR_API_KEY di environment variable, atau gunakan tombol web resmi kurir untuk melacak.",
    };
  }

  if (!courierCode) {
    return {
      ...base,
      verificationStatus: "missing_courier",
      message:
        "Pilih kurir pengiriman terlebih dahulu agar nomor resi dapat diverifikasi melalui API kurir.",
    };
  }

  let sawNotFound = false;
  let sawProviderError = false;

  try {
    if (rajaongkirKey) {
      const outcome = await trackViaRajaOngkir(
        courierCode,
        cleanAwb,
        rajaongkirKey,
        options?.lastPhoneNumber
      );
      if (outcome.kind === "found") {
        return { ...base, ...outcome.data, verificationStatus: "verified" };
      }
      if (outcome.kind === "not_found") sawNotFound = true;
      if (outcome.kind === "error") sawProviderError = true;
    }

    if (binderbyteKey) {
      const outcome = await trackViaBinderbyte(
        courierCode,
        cleanAwb,
        binderbyteKey
      );
      if (outcome.kind === "found") {
        return { ...base, ...outcome.data, verificationStatus: "verified" };
      }
      if (outcome.kind === "not_found") sawNotFound = true;
      if (outcome.kind === "error") sawProviderError = true;
    }

    if (biteshipKey) {
      const outcome = await trackViaBiteship(
        courierCode,
        cleanAwb,
        biteshipKey
      );
      if (outcome.kind === "found") {
        return { ...base, ...outcome.data, verificationStatus: "verified" };
      }
      if (outcome.kind === "not_found") sawNotFound = true;
      if (outcome.kind === "error") sawProviderError = true;
    }
  } catch (err) {
    sawProviderError = true;
    console.warn("Courier live tracking fallback to link:", err);
  }

  if (sawNotFound) {
    return {
      ...base,
      verificationStatus: "not_found",
      message:
        "Resi belum ditemukan di API kurir atau kurir belum didukung. Silakan cek kembali nomor resi atau gunakan web resmi kurir.",
    };
  }

  return {
    ...base,
    verificationStatus: sawProviderError ? "provider_error" : "not_found",
    message:
      "Gagal menghubungi API kurir sementara waktu. Silakan coba lagi atau cek langsung di web resmi kurir.",
  };
}
