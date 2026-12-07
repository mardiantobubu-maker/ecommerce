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

function stripHtml(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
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

  const hasRichOwnDesc = rawDesc.length >= 140 && rawDesc.toLowerCase().includes(title.toLowerCase().split(" ")[0]);
  const metaSource = hasRichOwnDesc
    ? `${rawDesc} ${priceSnippet}.`
    : generatedCore;

  const metaDescription =
    metaSource.length > 155
      ? `${metaSource.slice(0, 152).trimEnd()}...`
      : metaSource;

  const schemaDescription = rawDesc
    ? `${rawDesc} Produk ${title} (${category}) tersedia dengan ${variantText}. ${priceSnippet}, minimal pemesanan ${MIN_ORDER_PCS} unit dan potongan grosir 2%-5% untuk pembelian kodian.`
    : generatedCore;

  const paragraphs = [
    `${title} adalah produk kategori ${category} untuk ${gender.toLowerCase()} yang diproduksi langsung di konveksi Seragam Grosir menggunakan ${materialProfile.summary}. Produk ini tersedia dengan ${variantText} sehingga mudah disesuaikan untuk kebutuhan toko seragam, koperasi sekolah, maupun reseller daerah.`,
    `Pemesanan ${title} sangat fleksibel mulai dari minimal ${MIN_ORDER_PCS} unit per varian (kelipatan 5 unit) hingga pembelian grosir partai besar. ${kodiPrice > 0 ? `Harga per kodi (20 unit) mulai dari ${formatRupiah(kodiPrice)}, ditambah diskon otomatis 2% untuk minimal 5 kodi dan diskon 5% untuk pembelian 10 kodi ke atas.` : "Tersedia diskon grosir bertingkat 2% untuk pembelian minimal 5 kodi dan 5% untuk minimal 10 kodi."}`,
    `${stockKodi > 0 ? `Saat ini tersedia sekitar ${stockKodi} kodi (${stockUnits} unit) siap kemas dari gudang Jakarta.` : "Produksi berjalan rutin dari konveksi kami di Jakarta."} Setiap potong ${title} melewati kontrol kerapian jahitan dan kelengkapan ukuran sebelum dikirim ke seluruh Indonesia.`,
  ];

  const specs: ProductSpecRow[] = [
    { label: "Nama Produk", value: title },
    { label: "Kategori", value: category },
    { label: "Target Pengguna", value: gender },
    ...(colors.length > 0 ? [{ label: "Pilihan Warna", value: colors.join(", ") }] : []),
    ...(sleeves.length > 0 ? [{ label: "Jenis / Model", value: sleeves.join(", ") }] : []),
    ...(sizes.length > 0 ? [{ label: "Ukuran Tersedia", value: sizes.join(", ") }] : []),
    { label: "Bahan Utama", value: materialProfile.rows[0].value },
    {
      label: "Minimal Pemesanan",
      value: `${MIN_ORDER_PCS} Unit (kelipatan 5 unit, 1 kodi = ${KODI_SIZE} unit)`,
    },
    ...(stockUnits > 0
      ? [{ label: "Stok Siap Kirim", value: `${stockKodi} Kodi (${stockUnits} unit)` }]
      : []),
  ];

  return {
    metaDescription,
    schemaDescription,
    materialRows: materialProfile.rows,
    specs,
    paragraphs,
  };
}
