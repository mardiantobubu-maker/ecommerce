export interface CategoryLandingConfig {
  slug: string;
  categoryName: string;
  keyword: string;
  keywords?: string[];
  title: string;
  description: string;
  h1: string;
  subtitle: string;
  highlights: string[];
  seoTitle: string;
  seoParagraphs: string[];
}

export const CATEGORY_LANDING_MAP: Record<string, CategoryLandingConfig> = {
  "seragam-sd": {
    slug: "seragam-sd",
    categoryName: "Seragam SD",
    keyword: "Grosir Sekolah SD & Seragam SD Putih Merah Harga Kodian",
    keywords: [
      "grosir sekolah sd",
      "grosir sekolah",
      "grosir seragam sd",
      "grosir seragam sekolah sd",
      "seragam sd putih merah harga kodian",
      "supplier seragam sekolah sd",
    ],
    title: "Grosir Sekolah SD & Seragam SD Putih Merah Harga Kodian | SeragamGrosir",
    description:
      "Pusat grosir sekolah SD dan grosir seragam SD putih merah harga kodian langsung dari konveksi tangan pertama. Bahan Oxford & Famatex tebal, jahitan rapi, ukuran kelas 1-6 SD lengkap.",
    h1: "Grosir Sekolah SD & Seragam SD Putih Merah Harga Kodian",
    subtitle:
      "Pusat grosir sekolah SD terpercaya langsung dari konveksi tangan pertama. Pilihan lengkap baju putih, celana pendek/panjang, dan rok merah hati dengan harga kodian terbaik.",
    highlights: [
      "Harga kodian langsung pabrik (min. order 1 kodi / 20 pcs)",
      "Bahan Oxford & Famatex tebal, adem, dan tidak menerawang",
      "Ukuran lengkap untuk siswa kelas 1 hingga kelas 6 SD",
      "Jahitan standar konveksi profesional, kuat & tahan cuci",
    ],
    seoTitle: "Pusat Grosir Sekolah SD & Seragam SD Putih Merah Harga Kodian Terpercaya",
    seoParagraphs: [
      "SeragamGrosir hadir sebagai solusi grosir sekolah SD dan grosir seragam SD putih merah harga kodian bagi pemilik toko seragam, koperasi sekolah, maupun instansi pendidikan di seluruh Indonesia. Semua produk diproduksi langsung di konveksi kami sehingga kualitas jahitan dan ketebalan kain tetap terjaga dengan harga tangan pertama.",
      "Sebagai pusat grosir sekolah terpercaya, kami menyediakan atasan kemeja putih SD lengan pendek dan panjang berbahan Oxford berkualitas, serta bawahan celana pendek, celana panjang, dan rok merah hati berbahan Famatex/Nagata Drill yang awet dan tidak mudah luntur. Dapatkan potongan harga grosir tambahan untuk pembelian minimal 5 kodi dan 10 kodi.",
    ],
  },
  "seragam-smp": {
    slug: "seragam-smp",
    categoryName: "Seragam SMP",
    keyword: "Grosir Sekolah SMP & Supplier Seragam SMP Putih Biru",
    keywords: [
      "grosir sekolah smp",
      "grosir sekolah",
      "grosir seragam smp",
      "grosir seragam sekolah smp",
      "supplier seragam smp putih biru",
      "seragam smp bahan oxford famatex",
    ],
    title: "Grosir Sekolah SMP & Supplier Seragam SMP Putih Biru | SeragamGrosir",
    description:
      "Pusat grosir sekolah SMP & supplier seragam SMP putih biru bahan Oxford dan Famatex berkualitas tinggi. Tersedia kemeja putih, celana & rok biru SMP harga grosir kodian langsung konveksi.",
    h1: "Grosir Sekolah SMP & Supplier Seragam SMP Putih Biru",
    subtitle:
      "Pusat grosir sekolah SMP terpercaya dengan bahan Oxford dan Famatex pilihan yang adem, rapi, dan awet untuk kebutuhan toko seragam, reseller, dan koperasi sekolah.",
    highlights: [
      "Atasan kemeja putih bahan Oxford tebal & menyerap keringat",
      "Bawahan celana & rok biru dongker bahan Famatex tidak mudah pudar",
      "Tersedia model lengan pendek, lengan panjang, dan muslim",
      "Harga grosir kodian khusus reseller, toko, & koperasi sekolah",
    ],
    seoTitle: "Pusat Grosir Sekolah SMP & Supplier Seragam SMP Putih Biru Berkualitas",
    seoParagraphs: [
      "Sebagai pusat grosir sekolah SMP dan supplier seragam SMP putih biru bahan Oxford & Famatex, kami memahami pentingnya kenyamanan dan kerapian seragam bagi siswa sekolah menengah pertama. Kain Oxford yang kami gunakan memiliki tekstur tenunan padat namun tetap sejuk, sementara kain Famatex untuk celana dan rok biru memiliki ketahanan warna yang sangat baik.",
      "Kami melayani pemesanan grosir sekolah SMP secara kodian untuk kebutuhan toko pakaian sekolah, distributor daerah, hingga pengadaan koperasi sekolah dengan stok siap kirim dan ukuran lengkap.",
    ],
  },
  "seragam-sma": {
    slug: "seragam-sma",
    categoryName: "Seragam SMA",
    keyword: "Grosir Sekolah SMA & Distributor Seragam SMA Putih Abu-Abu",
    keywords: [
      "grosir sekolah sma",
      "grosir sekolah",
      "grosir seragam sma",
      "grosir seragam sekolah sma",
      "distributor seragam sma putih abu-abu",
      "seragam sma tangan pertama",
    ],
    title: "Grosir Sekolah SMA & Distributor Seragam SMA Putih Abu-Abu | SeragamGrosir",
    description:
      "Pusat grosir sekolah SMA & distributor seragam SMA putih abu-abu tangan pertama langsung dari pabrik konveksi. Ukuran lengkap S-XXXL, bahan Oxford & Famatex premium, harga grosir kodian termurah.",
    h1: "Grosir Sekolah SMA & Distributor Seragam SMA Putih Abu-Abu",
    subtitle:
      "Pusat grosir sekolah SMA/SMK putih abu-abu langsung dari pabrik konveksi tangan pertama. Potongan modern, bahan nyaman, dan margin keuntungan terbaik untuk mitra toko & pengadaan.",
    highlights: [
      "Harga tangan pertama langsung dari pabrik konveksi",
      "Pilihan ukuran lengkap mulai dari S, M, L, XL hingga XXXL",
      "Tersedia baju putih SMA, celana abu-abu, dan rok span/rempel abu-abu",
      "Siap melayani pengiriman partai besar ke seluruh Indonesia",
    ],
    seoTitle: "Pusat Grosir Sekolah SMA & Distributor Seragam SMA Putih Abu-Abu Langsung Pabrik",
    seoParagraphs: [
      "Menemukan pusat grosir sekolah SMA dan distributor seragam SMA putih abu-abu tangan pertama adalah kunci agar usaha toko seragam atau koperasi sekolah Anda tetap kompetitif. SeragamGrosir memproduksi seragam SMA dengan pola potongan yang rapi, jahitan kokoh, dan pilihan bahan Oxford maupun Famatex/Twist berkualitas.",
      "Layanan grosir sekolah SMA kami mencakup variasi lengan pendek dan lengan panjang serta ukuran standar hingga jumbo untuk siswa SMA dan SMK. Hubungi tim kami atau pesan langsung secara kodian melalui website.",
    ],
  },
  "seragam-pramuka": {
    slug: "seragam-pramuka",
    categoryName: "Seragam Pramuka",
    keyword: "Grosir Seragam Pramuka Lengkap SD SMP SMA",
    title: "Grosir Seragam Pramuka Lengkap SD SMP SMA | SeragamGrosir",
    description:
      "Grosir seragam pramuka lengkap SD, SMP, SMA (siaga, penggalang, penegak) harga kodian langsung konveksi. Bahan coklat muda & coklat tua berkualitas, stok selalu siap.",
    h1: "Grosir Seragam Pramuka Lengkap SD SMP SMA",
    subtitle:
      "Pusat grosir seragam pramuka lengkap untuk semua jenjang SD, SMP, dan SMA. Tersedia baju coklat muda model siaga & penggalang serta celana/rok coklat tua harga kodian.",
    highlights: [
      "Model lengkap: Pramuka Siaga (SD), Penggalang (SMP), & Penegak (SMA)",
      "Warna coklat susu & coklat tua sesuai standar Kwarnas",
      "Bahan Famatex, Oxford, dan Rapilo yang kuat dan tidak mudah kusut",
      "Tersedia lengan pendek, lengan panjang, dan paket grosir kodian",
    ],
    seoTitle: "Grosir Seragam Pramuka Lengkap SD SMP SMA Harga Kodian",
    seoParagraphs: [
      "SeragamGrosir menyediakan grosir seragam pramuka lengkap SD SMP SMA dengan standar warna dan model sesuai ketentuan resmi. Mulai dari kemeja pramuka siaga dengan lis coklat tua di bagian lengan dan kerah, hingga kemeja penggalang dan penegak dengan dua saku depan.",
      "Seluruh produk baju, celana kempol, celana panjang, dan rok pramuka tersedia dalam jumlah kodian untuk memenuhi kebutuhan rutin sekolah, pramuka gugus depan, serta toko seragam di seluruh nusantara.",
    ],
  },
  "seragam-batik": {
    slug: "seragam-batik",
    categoryName: "Seragam Batik",
    keyword: "Konveksi Seragam Batik Sekolah Custom Jakarta",
    title: "Konveksi Seragam Batik Sekolah Custom Jakarta | SeragamGrosir",
    description:
      "Konveksi seragam batik sekolah custom Jakarta untuk TK, SD, SMP, dan SMA. Bisa cetak motif & logo sekolah sendiri, bahan katun & BSY adem, harga grosir tangan pertama.",
    h1: "Konveksi Seragam Batik Sekolah Custom Jakarta",
    subtitle:
      "Layanan konveksi seragam batik sekolah custom Jakarta untuk jenjang TK, SD, SMP, dan SMA. Tersedia stok motif nasional siap kirim dan layanan cetak motif/logo sekolah sendiri.",
    highlights: [
      "Melayani pemesanan batik sekolah custom motif & logo yayasan/sekolah",
      "Pilihan bahan katun prima, katun primisima, hingga BSY yang adem",
      "Hasil cetak warna tajam, tidak mudah luntur, dan jahitan rapi",
      "Lokasi produksi strategis di Jakarta, siap kirim ke seluruh Indonesia",
    ],
    seoTitle: "Konveksi Seragam Batik Sekolah Custom Jakarta Terpercaya",
    seoParagraphs: [
      "Sedang mencari konveksi seragam batik sekolah custom Jakarta yang berpengalaman menangani pengadaan sekolah negeri maupun swasta? SeragamGrosir melayani pembuatan seragam batik sekolah custom mulai dari desain motif, pencantuman logo sekolah, hingga proses jahit siap pakai.",
      "Selain pesanan custom, kami juga menyediakan stok seragam batik sekolah motif umum/nasional dengan harga grosir kodian yang siap langsung dikirim. Konsultasikan kebutuhan jumlah, ukuran, dan bahan seragam batik sekolah Anda bersama tim kami.",
    ],
  },
  aksesoris: {
    slug: "aksesoris",
    categoryName: "Aksesoris",
    keyword: "Grosir Aksesoris Seragam Sekolah Topi Dasi Gesper SD SMP SMA",
    title: "Grosir Aksesoris Seragam Sekolah Topi Dasi Gesper | SeragamGrosir",
    description:
      "Grosir aksesoris seragam sekolah SD, SMP, SMA lengkap: topi sekolah bordir Tut Wuri Handayani, dasi sekolah, dan gesper ikat pinggang harga kodian langsung konveksi.",
    h1: "Grosir Aksesoris Seragam Sekolah SD, SMP & SMA",
    subtitle:
      "Pusat grosir perlengkapan aksesoris sekolah harga kodian langsung dari konveksi: tersedia topi sekolah, dasi sekolah, dan gesper untuk jenjang SD, SMP, dan SMA.",
    highlights: [
      "Lengkap untuk jenjang SD (merah), SMP (biru dongker), dan SMA (abu-abu)",
      "Topi & dasi dengan bordir logo Tut Wuri Handayani yang rapi",
      "Gesper kuat dengan kepala logam & tali nilon tahan lama",
      "Harga grosir kodian langsung pabrik untuk toko seragam & koperasi",
    ],
    seoTitle: "Pusat Grosir Aksesoris Perlengkapan Seragam Sekolah Lengkap",
    seoParagraphs: [
      "SeragamGrosir menyediakan perlengkapan dan aksesoris seragam sekolah SD, SMP, dan SMA lengkap dalam pembelian grosir kodian. Mulai dari topi sekolah, dasi sekolah dengan perekat/karet praktis, hingga gesper ikat pinggang berlogo resmi.",
      "Semua produk aksesoris dikerjakan dengan standar bahan yang awet, jahitan rapi, dan harga tangan pertama sehingga sangat menguntungkan untuk stok toko seragam maupun pengadaan koperasi sekolah.",
    ],
  },
};

export const CATEGORY_NAME_TO_SLUG: Record<string, string> = {
  "Seragam SD": "/seragam-sd",
  "Seragam SMP": "/seragam-smp",
  "Seragam SMA": "/seragam-sma",
  "Seragam Pramuka": "/seragam-pramuka",
  "Seragam Batik": "/seragam-batik",
  "Aksesoris": "/aksesoris",
  "Aksesori": "/aksesoris",
  "Aksesori Sekolah": "/aksesoris",
};

const ACCESSORY_CATEGORY_ALIASES = new Set([
  "aksesoris",
  "aksesori",
  "aksesori sekolah",
  "aksesoris sekolah",
]);

const KNOWN_CATEGORY_QUERIES = new Set([
  "seragam sd",
  "seragam smp",
  "seragam sma",
  "seragam pramuka",
  "seragam batik",
  "seragam olahraga",
  ...ACCESSORY_CATEGORY_ALIASES,
]);

/** Extract category string from either a string value or category object. */
export function extractCategoryName(category: unknown): string {
  if (typeof category === "object" && category !== null && "name" in category) {
    return String((category as { name?: unknown }).name || "");
  }
  return typeof category === "string" ? category : "";
}

/** Normalize category names (including Aksesoris/Aksesori variants) for comparison. */
export function normalizeCategoryKey(categoryName: string): string {
  const low = categoryName.trim().toLowerCase();
  if (ACCESSORY_CATEGORY_ALIASES.has(low) || low.includes("aksesori")) {
    return "aksesoris";
  }
  return low;
}

/**
 * Match a product strictly against its assigned category (never by title text),
 * while still supporting Aksesoris aliases and legacy Rok/Celana category labels.
 */
export function matchesProductCategory(
  productCategory: unknown,
  targetCategory: string
): boolean {
  const itemCat = normalizeCategoryKey(extractCategoryName(productCategory));
  const targetCat = normalizeCategoryKey(targetCategory);
  if (!itemCat || !targetCat) return false;
  if (itemCat === targetCat) return true;

  const isLegacyGarmentCategory =
    itemCat.startsWith("rok ") || itemCat.startsWith("celana ");
  if (
    isLegacyGarmentCategory &&
    !itemCat.includes("pramuka") &&
    !itemCat.includes("batik") &&
    !itemCat.includes("olahraga")
  ) {
    if (targetCat === "seragam sd") return /\bsd\b/.test(itemCat);
    if (targetCat === "seragam smp") return /\bsmp\b/.test(itemCat);
    if (targetCat === "seragam sma") return /\bsma\b/.test(itemCat);
  }

  return false;
}

/** Check whether a query string corresponds to a category filter name. */
export function isCategorySearchQuery(query: string): boolean {
  return KNOWN_CATEGORY_QUERIES.has(query.trim().toLowerCase());
}
