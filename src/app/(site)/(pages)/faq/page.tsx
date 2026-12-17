import FAQ from "@/components/FAQ";
import { domain, generateFaqSchema } from "@/lib/seo";
import { FAQ_ITEMS } from "@/lib/faq-data";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "FAQ & Pertanyaan Umum Seragam Sekolah",
  description: "Temukan jawaban untuk pertanyaan umum tentang pemesanan seragam sekolah, grosir kodian, pengiriman, pembayaran, dan garansi.",
  keywords: ["faq seragam sekolah", "grosir seragam sekolah", "cara pesan seragam sekolah", "seragam sekolah"],
  alternates: { canonical: `${domain}/faq` },
};

const FAQPage = () => {
  const faqSchema = generateFaqSchema(FAQ_ITEMS);

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <FAQ />
    </main>
  );
};

export default FAQPage;
