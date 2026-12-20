export const COURIER_OPTIONS = [
  "JNE",
  "J&T",
  "SiCepat",
  "AnterAja",
  "Pos Indonesia",
] as const;

export interface TrackingHistoryItem {
  date: string;
  desc: string;
  location?: string;
}

export interface CourierTrackingResult {
  liveAvailable: boolean;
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

export function normalizeCourierCode(courier?: string | null): string {
  const raw = String(courier || "")
    .trim()
    .toLowerCase();
  if (!raw) return "";
  if (raw.includes("jne")) return "jne";
  if (raw.includes("j&t") || raw.includes("jnt") || raw.includes("jet")) {
    return "jnt";
  }
  if (raw.includes("sicepat")) return "sicepat";
  if (raw.includes("anteraja")) return "anteraja";
  if (raw.includes("pos")) return "pos";
  if (raw.includes("tiki")) return "tiki";
  if (raw.includes("wahana")) return "wahana";
  if (raw.includes("ninja")) return "ninja";
  if (raw.includes("lion")) return "lion";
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
    case "sicepat":
      return `https://www.sicepat.com/check-resi?resi=${encodedAwb}`;
    case "anteraja":
      return `https://anteraja.id/tracking?awb=${encodedAwb}`;
    case "pos":
      return `https://www.posindonesia.co.id/id/tracking/${encodedAwb}`;
    default:
      return getCekResiUrl(cleanAwb);
  }
}

async function trackViaBinderbyte(
  courierCode: string,
  awb: string,
  apiKey: string
): Promise<Partial<CourierTrackingResult> | null> {
  if (!courierCode) return null;
  const url = `https://api.binderbyte.com/v1/track?api_key=${encodeURIComponent(
    apiKey
  )}&courier=${encodeURIComponent(courierCode)}&awb=${encodeURIComponent(awb)}`;

  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.status !== 200 || !json?.data) {
    return null;
  }

  const summary = json.data.summary || {};
  const detail = json.data.detail || {};
  const historyRaw = Array.isArray(json.data.history) ? json.data.history : [];

  return {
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
  };
}

async function trackViaBiteship(
  courierCode: string,
  awb: string,
  apiKey: string
): Promise<Partial<CourierTrackingResult> | null> {
  if (!courierCode) return null;
  const url = `https://api.biteship.com/v1/trackings/${encodeURIComponent(
    awb
  )}/couriers/${encodeURIComponent(courierCode)}`;

  const res = await fetch(url, {
    headers: { Authorization: apiKey },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    return null;
  }

  const historyRaw = Array.isArray(json.history) ? json.history : [];
  return {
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
  };
}

async function trackViaRajaOngkir(
  courierCode: string,
  awb: string,
  apiKey: string
): Promise<Partial<CourierTrackingResult> | null> {
  if (!courierCode) return null;
  const url = `https://rajaongkir.komerce.id/api/v1/track/waybill?awb=${encodeURIComponent(
    awb
  )}&courier=${encodeURIComponent(courierCode)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { key: apiKey },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.data) {
    return null;
  }

  const summary = json.data.summary || {};
  const details = json.data.details || {};
  const manifestRaw = Array.isArray(json.data.manifest)
    ? json.data.manifest
    : [];

  return {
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
  };
}

export async function trackWaybill(
  courier: string | null | undefined,
  awb: string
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

  try {
    if (binderbyteKey && courierCode) {
      const result = await trackViaBinderbyte(
        courierCode,
        cleanAwb,
        binderbyteKey
      );
      if (result) return { ...base, ...result };
    }

    if (biteshipKey && courierCode) {
      const result = await trackViaBiteship(courierCode, cleanAwb, biteshipKey);
      if (result) return { ...base, ...result };
    }

    if (rajaongkirKey && courierCode) {
      const result = await trackViaRajaOngkir(
        courierCode,
        cleanAwb,
        rajaongkirKey
      );
      if (result) return { ...base, ...result };
    }
  } catch (err) {
    console.warn("Courier live tracking fallback to link:", err);
  }

  const hasAnyKey = Boolean(binderbyteKey || biteshipKey || rajaongkirKey);
  return {
    ...base,
    message: hasAnyKey
      ? "Resi belum ditemukan di API kurir atau kurir belum didukung. Silakan cek langsung di web resmi kurir."
      : "Tracking otomatis API kurir belum aktif (tambahkan BINDERBYTE_API_KEY, BITESHIP_API_KEY, atau RAJAONGKIR_API_KEY). Gunakan tombol web resmi kurir untuk melacak.",
  };
}
