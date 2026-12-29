import {
  KODI_SIZE,
  MIN_ORDER_PCS,
  calculateKodiPrice,
  formatRupiah,
} from "@/utils/kodiPricing";

export interface MaterialSpecRow {
  label: string;
  value: string;
}

export interface ProductSpecRow {
  label: string;
  value: string;
}

export interface ProductSeoDetails {
  metaDescription: string;
  schemaDescription: string;
  materialRows: MaterialSpecRow[];
  specs: ProductSpecRow[];
  paragraphs: string[];
}

export type ProductSpecifications = Record<string, string>;

export const EXTENDED_DESCRIPTION_SPEC_KEY = "__extended_description";

/** Clean raw specifications JSON/object from Supabase while keeping internal metadata keys. */
export function sanitizeSpecificationsObject(raw: unknown): ProductSpecifications {
  if (!raw) return {};

  let source: unknown = raw;
  if (typeof raw === "string") {
    try {
      source = JSON.parse(raw);
    } catch {
      return {};
    }
  }

  if (typeof source !== "object" || Array.isArray(source)) {
    return {};
  }

  const result: ProductSpecifications = {};
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    const cleanKey = String(key || "").trim();
    const cleanVal = typeof value === "string" ? value.trim() : String(value ?? "").trim();
    if (cleanKey && cleanVal) {
      result[cleanKey] = cleanVal;
    }
  }
  return result;
}

/** Split raw specifications into displayable spec rows and optional extended description text. */
export function parseProductSpecifications(raw: unknown): {
  specsMap: ProductSpecifications;
  extendedDescription: string;
} {
  const cleaned = sanitizeSpecificationsObject(raw);
  const extendedDescription = cleaned[EXTENDED_DESCRIPTION_SPEC_KEY] || "";
  const specsMap: ProductSpecifications = {};

  for (const [key, value] of Object.entries(cleaned)) {
    if (!key.startsWith("__")) {
      specsMap[key] = value;
    }
  }

  return { specsMap, extendedDescription };
}

/** Normalize raw specifications JSON/object into displayable specification key-value pairs. */
export function normalizeSpecifications(raw: unknown): ProductSpecifications {
  return parseProductSpecifications(raw).specsMap;
}

/** Build the JSON payload (or null if empty) to persist in products.specifications. */
export function buildSpecificationsPayload(
  specsMap: ProductSpecifications,
  extendedDescription: string,
  defaultExtendedDescription?: string
): ProductSpecifications | null {
  const payload: ProductSpecifications = { ...normalizeSpecifications(specsMap) };
  const trimmedExt = extendedDescription.trim();
  const trimmedDefault = (defaultExtendedDescription || "").trim();

  if (trimmedExt && trimmedExt !== trimmedDefault) {
    payload[EXTENDED_DESCRIPTION_SPEC_KEY] = trimmedExt;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

function stripHtml(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function truncateMetaDescription(text: string, maxLength = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 3);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary =
    lastSpace > Math.floor(maxLength * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${boundary.replace(/[,;:\s-]+$/, "")}...`;
}

function getMaterialProfile(title: string, category: string): {
  summary: string;
  rows: MaterialSpecRow[];
} {
  const haystack = `${title} ${category}`.toLowerCase();

  if (haystack.includes("gesper") || haystack.includes("ikat pinggang")) {
    return {
      summary: "nilon/kanvas tebal dengan kepala gesper logam kokoh",
      rows: [
        { label: "Bahan Utama", value: "Tali Nilon / Kanvas Tebal + Kepala Logam Anti Karat" },
        { label: "Perawatan", value: "Lap dengan kain lembap atau sikat lembut, keringkan di tempat teduh." },
        { label: "Konstruksi", value: "Jepit & pengunci presisi standar perlengkapan sekolah" },
      ],
    };
  }

  if (haystack.includes("dasi") || haystack.includes("topi") || haystack.includes("aksesori")) {
    return {
      summary: "kain Drill / Famatex tebal dengan bordir rapi",
      rows: [
        { label: "Bahan Utama", value: "Kain Drill / Famatex Pilihan + Bordir Rapi" },
        { label: "Perawatan", value: "Cuci lembut dengan tangan, jangan diperas keras agar bentuk tetap rapi." },
        { label: "Jahitan", value: "Rapi & kuat standar konveksi perlengkapan sekolah" },
      ],
    };
  }

  if (haystack.includes("batik")) {
    return {
      summary: "kain Katun Prima / BSY adem dengan motif tajam tahan cuci",
      rows: [
        { label: "Bahan Utama", value: "Katun Prima / BSY Premium (Adem & Menyerap Keringat)" },
        { label: "Perawatan", value: "Cuci terpisah suhu normal, hindari pemutih agar warna motif tetap cerah." },
        { label: "Jahitan", value: "Jahitan ganda rapi standar konveksi garmen" },
      ],
    };
  }

  if (haystack.includes("celana") || haystack.includes("rok")) {
    return {
      summary: "kain Famatex / Nagata Drill tebal yang awet dan tidak mudah luntur",
      rows: [
        { label: "Bahan Utama", value: "Famatex / Nagata Drill Grade Konveksi (Tebal & Tahan Lama)" },
        { label: "Perawatan", value: "Cuci mesin suhu normal, setrika suhu sedang, hindari pemutih." },
        { label: "Jahitan", value: "Jahitan ganda ekstra kuat + karet/resleting kokoh" },
      ],
    };
  }

  if (haystack.includes("pramuka")) {
    return {
      summary: "kain Oxford / Famatex warna cokelat standar Kwarnas",
      rows: [
        { label: "Bahan Utama", value: "Katun Oxford / Famatex Standar Kwarnas (Adem & Tidak Terawang)" },
        { label: "Perawatan", value: "Cuci suhu normal, balik pakaian saat menjemur agar warna cokelat tetap awet." },
        { label: "Jahitan", value: "Jahitan ganda ekstra kuat standar konveksi sekolah" },
      ],
    };
  }

  return {
    summary: "kain Katun Oxford / TC grade konveksi yang adem dan tidak menerawang",
    rows: [
      { label: "Bahan Utama", value: "Katun Oxford / TC Premium (Adem, Halus & Tidak Mudah Kusut)" },
      { label: "Perawatan", value: "Cuci mesin atau tangan suhu normal, jangan gunakan pemutih." },
      { label: "Jahitan", value: "Jahitan ganda ekstra kuat standar konveksi sekolah" },
    ],
  };
}

export function buildProductSeoDetails(product: any): ProductSeoDetails {
  const title = (product?.title || "Seragam Sekolah").trim();
  const category = (product?.category || "Seragam Sekolah").trim();
  const gender = (product?.gender || "Uniseks").trim();
  const colors = Array.isArray(product?.colors) && product.colors.length > 0 ? product.colors : [];
  const sizes = Array.isArray(product?.sizes) && product.sizes.length > 0 ? product.sizes : [];
  const sleeves = Array.isArray(product?.sleeves) && product.sleeves.length > 0 ? product.sleeves : [];

  const unitPrice = Number(product?.discountedPrice || product?.price || 0);
  const kodiPrice = unitPrice > 0 ? calculateKodiPrice(unitPrice) : 0;
  const stockUnits = Number(product?.stock || 0);
  const stockKodi = stockUnits > 0 ? Math.floor(stockUnits / KODI_SIZE) : 0;

  const rawDesc = stripHtml(product?.description);
  const materialProfile = getMaterialProfile(title, category);
  const { specsMap: customSpecs, extendedDescription } = parseProductSpecifications(
    product?.specifications
  );

  const resolvedMaterialRows: MaterialSpecRow[] = materialProfile.rows.map((row) => ({
    label: row.label,
    value: customSpecs[row.label] || row.value,
  }));

  const variantParts: string[] = [];
  if (sleeves.length > 0) variantParts.push(`pilihan ${sleeves.join("/")}`);
  if (colors.length > 0) variantParts.push(`warna ${colors.join(", ")}`);
  if (sizes.length > 0) variantParts.push(`ukuran ${sizes.join(", ")}`);

  const variantText = variantParts.length > 0 ? variantParts.join(", ") : "berbagai pilihan ukuran lengkap";
  const priceSnippet = kodiPrice > 0
    ? `Harga grosir ${formatRupiah(kodiPrice)}/kodi (${formatRupiah(unitPrice)}/pcs)`
    : "Harga grosir pabrik langsung konveksi";

  const generatedCore =
    `Jual grosir ${title} kategori ${category} langsung konveksi tangan pertama dengan ${materialProfile.summary}. ` +
    `Tersedia ${variantText}. ${priceSnippet}, minimal order ${MIN_ORDER_PCS} pcs (kelipatan 5 pcs).`;

  const normalizedTitle = title.toLowerCase();
  const hasUniqueOwnDesc =
    rawDesc.length >= 100 &&
    rawDesc.toLowerCase().includes(normalizedTitle) &&
    !/^spesifikasi\b/i.test(rawDesc);

  const compactGeneratedMeta =
    `Grosir ${title} (${category}) langsung konveksi harga pabrik. ` +
    `Tersedia ${variantText}. ${priceSnippet}.`;

  const metaSource = hasUniqueOwnDesc
    ? rawDesc.toLowerCase().startsWith(normalizedTitle)
      ? `${rawDesc} ${priceSnippet}.`
      : `${title}. ${rawDesc} ${priceSnippet}.`
    : compactGeneratedMeta;

  const metaDescription = truncateMetaDescription(metaSource, 155);

  const defaultParagraphs = [
    `${title} adalah produk kategori ${category} untuk ${gender.toLowerCase()} yang diproduksi langsung di konveksi Seragam Grosir menggunakan ${materialProfile.summary}. Produk ini tersedia dengan ${variantText} sehingga mudah disesuaikan untuk kebutuhan toko seragam, koperasi sekolah, maupun reseller daerah.`,
    `Pemesanan ${title} sangat fleksibel mulai dari minimal ${MIN_ORDER_PCS} unit per varian (kelipatan 5 unit) hingga pembelian grosir partai besar. ${kodiPrice > 0 ? `Harga per kodi (20 unit) mulai dari ${formatRupiah(kodiPrice)}, ditambah diskon otomatis 2% untuk minimal 5 kodi dan diskon 5% untuk pembelian 10 kodi ke atas.` : "Tersedia diskon grosir bertingkat 2% untuk pembelian minimal 5 kodi dan 5% untuk minimal 10 kodi."}`,
    `${stockKodi > 0 ? `Saat ini tersedia sekitar ${stockKodi} kodi (${stockUnits} unit) siap kemas dari gudang Jakarta.` : "Produksi berjalan rutin dari konveksi kami di Jakarta."} Setiap potong ${title} melewati kontrol kerapian jahitan dan kelengkapan ukuran sebelum dikirim ke seluruh Indonesia.`,
  ];

  const customParagraphs = extendedDescription
    ? extendedDescription
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const paragraphs = customParagraphs.length > 0 ? customParagraphs : defaultParagraphs;

  const schemaDescription = rawDesc
    ? `${rawDesc} ${customParagraphs.length > 0 ? customParagraphs.join(" ") : `Produk ${title} (${category}) tersedia dengan ${variantText}. ${priceSnippet}, minimal pemesanan ${MIN_ORDER_PCS} unit dan potongan grosir 2%-5% untuk pembelian kodian.`}`
    : (customParagraphs.length > 0 ? customParagraphs.join(" ") : generatedCore);

  const extraMaterialRows = resolvedMaterialRows.filter(
    (row) => row.label !== "Bahan Utama"
  );

  const defaultSpecs: ProductSpecRow[] = [
    { label: "Nama Produk", value: title },
    { label: "Kategori", value: category },
    { label: "Target Pengguna", value: gender },
    ...(colors.length > 0 ? [{ label: "Pilihan Warna", value: colors.join(", ") }] : []),
    ...(sleeves.length > 0 ? [{ label: "Jenis / Model", value: sleeves.join(", ") }] : []),
    ...(sizes.length > 0 ? [{ label: "Ukuran Tersedia", value: sizes.join(", ") }] : []),
    { label: "Bahan Utama", value: resolvedMaterialRows[0]?.value || materialProfile.rows[0].value },
    ...extraMaterialRows,
    {
      label: "Minimal Pemesanan",
      value: `${MIN_ORDER_PCS} Unit (kelipatan 5 unit, 1 kodi = ${KODI_SIZE} unit)`,
    },
    ...(stockUnits > 0
      ? [{ label: "Stok Siap Kirim", value: `${stockKodi} Kodi (${stockUnits} unit)` }]
      : []),
  ];

  const usedLabels = new Set<string>();
  const specs: ProductSpecRow[] = defaultSpecs.map((row) => {
    usedLabels.add(row.label.toLowerCase());
    return {
      label: row.label,
      value: customSpecs[row.label] || row.value,
    };
  });

  for (const [label, value] of Object.entries(customSpecs)) {
    if (!usedLabels.has(label.toLowerCase())) {
      specs.push({ label, value });
    }
  }

  return {
    metaDescription,
    schemaDescription,
    materialRows: resolvedMaterialRows,
    specs,
    paragraphs,
  };
}
