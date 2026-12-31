"use client";
import type { BlogItem } from "@/types/blogItem";
import Breadcrumb from "../Common/Breadcrumb";
import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import BlogShareButtons from "../Blog/BlogShareButtons";
import BlogItemCard from "../Blog/BlogItem";
import { normalizeImageSrc } from "@/lib/image-url";

const CATEGORY_QUICK_LINKS = [
  { label: "Grosir Seragam SD", href: "/seragam-sd" },
  { label: "Grosir Seragam SMP", href: "/seragam-smp" },
  { label: "Grosir Seragam SMA", href: "/seragam-sma" },
  { label: "Seragam Pramuka", href: "/seragam-pramuka" },
  { label: "Aksesoris Sekolah", href: "/aksesoris" },
  { label: "Semua Katalog", href: "/seragamsekolah" },
];

const BlogDetails = ({
  blog,
  relatedBlogs = [],
}: {
  blog: BlogItem;
  relatedBlogs?: BlogItem[];
}) => {
  const [readingNow, setReadingNow] = useState(1);
  const [currentViews, setCurrentViews] = useState(blog.views || 0);

  useEffect(() => {
    let isMounted = true;

    if (blog.id) {
      // 1. Increment view count via server API (bypasses RLS & works immediately)
      fetch('/api/blogs/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blogId: blog.id }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isMounted && data && typeof data.views === 'number') {
            setCurrentViews(data.views);
          }
        })
        .catch((err) => console.error("Error updating views:", err));

      // 2. Setup Realtime Channel untuk Views & Presence (Sedang Membaca)
      const channel = supabase.channel(`blog-${blog.id}-stats`, {
        config: {
          presence: {
            key: blog.id.toString(),
          },
        },
      });

      channel
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'blogs',
            filter: `id=eq.${blog.id}`
          },
          (payload) => {
            if (isMounted && payload.new && typeof payload.new.views === 'number') {
              setCurrentViews(payload.new.views);
            }
          }
        )
        .on('presence', { event: 'sync' }, () => {
          const newState = channel.presenceState();
          const count = Object.keys(newState).length;
          if (isMounted) {
            // Kita gunakan count + random offset kecil jika ingin terlihat lebih ramai, 
            // atau murni count untuk data yang benar-benar akurat.
            // User minta "bener-bener real time", jadi kita beri data asli.
            setReadingNow(count > 0 ? count : 1);
          }
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({
              user_id: Math.random().toString(36).substring(7),
              online_at: new Date().toISOString(),
            });
          }
        });

      return () => {
        isMounted = false;
        supabase.removeChannel(channel);
      };
    }
    return () => { isMounted = false; };
  }, [blog.id]);

  return (
    <>
      <Breadcrumb title="Detail Blog" pages={["detail blog"]} headingAs="p" />
      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-20 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div className="rounded-[10px] overflow-hidden mb-7.5 bg-gray-50 group relative">
            <Image
              className="rounded-[10px] w-full object-contain max-h-[500px]"
              src={normalizeImageSrc(blog.img || (blog as any).image_url, "/images/products/terbaru-seragam-sd.webp")}
              alt={blog.title}
              width={750}
              height={477}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 70vw, 800px"
              priority
            />
          </div>

            <span className="flex items-center gap-3 mb-6">
              <span className="text-dark-4 text-sm font-medium">
                {(() => {
                  // Prioritaskan data tanggal manual dari Admin jika ada
                  if (blog.date) return blog.date;

                  const dateToUse = blog.updated_at || blog.created_at;
                  if (!dateToUse) return "Tanpa Tanggal";
                  
                  const date = new Date(dateToUse);
                  const now = new Date();
                  const diffInHours = Math.abs(now.getTime() - date.getTime()) / 36e5;
                  
                  if (diffInHours < 24) {
                    return "Baru saja diperbarui";
                  }
                  
                  return date.toLocaleDateString('id-ID', { 
                    day: 'numeric', 
                    month: 'short', 
                    year: 'numeric' 
                  });
                })()}
              </span>

              {/* <!-- divider --> */}
              <span className="block w-px h-4 bg-gray-4"></span>

              {/* Real-time Dilihat */}
              <div className="flex items-center gap-1.5 group cursor-default">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue"></span>
                </span>
                <span className="ease-out duration-200 text-blue font-bold text-sm">
                  {currentViews} Dilihat
                </span>
              </div>

              {/* <!-- divider --> */}
              <span className="block w-px h-4 bg-gray-4"></span>

              {/* Real-time Sedang Membaca */}
              <div className="flex items-center gap-1.5 cursor-default bg-blue/5 px-2.5 py-0.5 rounded-full">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green"></span>
                </span>
                <span className="text-[11px] font-bold text-dark-4 uppercase tracking-wider">
                  {readingNow} Sedang Membaca
                </span>
              </div>
            </span>

            <div className="blog-power-bar">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl leading-[1.2]">
                {blog.title}
              </h1>
            </div>

            {blog.content ? (
              <div
                className="blog-content-dynamic"
                dangerouslySetInnerHTML={{ __html: blog.content }}
              />
            ) : (
              <>
                <div className="blog-power-bar !mb-12">
                  <h2 className="text-xl sm:text-2xl lg:text-3xl leading-tight">
                    Mengapa Cara Memilih Seragam Sekolah yang Nyaman dan Awet untuk Buah Hati - Awet & Nyaman Sangat Penting?
                  </h2>
                </div>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Memasuki tahun ajaran baru, salah satu persiapan terpenting bagi orang tua adalah menyediakan seragam sekolah yang berkualitas. Seragam bukan sekadar pakaian formal, melainkan identitas dan kenyamanan anak selama belajar di sekolah seharian penuh. Memilih seragam yang tepat dapat meningkatkan rasa percaya diri anak dan memastikan mereka tetap fokus pada pelajaran.
                </p>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Kualitas bahan adalah faktor utama yang harus diperhatikan. Seragam sekolah yang baik biasanya terbuat dari campuran katun dan poliester. Katun memberikan sirkulasi udara yang baik (adem), sementara poliester membuat seragam tidak mudah kusut dan lebih awet setelah dicuci berulang kali. Untuk daerah tropis seperti Indonesia, pastikan bahan yang digunakan cukup menyerap keringat.
                </p>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Selain bahan, ukuran juga menjadi kunci utama. Anak-anak berada dalam masa pertumbuhan yang cepat, sehingga sangat disarankan untuk memilih ukuran yang sedikit lebih longgar namun tetap rapi. Hal ini memberikan ruang bagi anak untuk bergerak aktif dan memastikan seragam dapat digunakan dalam jangka waktu yang lebih lama.
                </p>

                <div className="mt-7.5">
                  <h3 className="font-bold text-dark text-[26px] leading-tight mb-6">
                    Hal yang Perlu Diperhatikan Saat Membeli Seragam:
                  </h3>

                  <ul className="list-disc pl-6 text-[#212121]">
                    <li>Pastikan jahitan rapi dan kuat, terutama di bagian kerah and ketiak.</li>
                    <li>Pilih warna kain yang pekat dan tidak mudah luntur saat dicuci.</li>
                    <li>Cek kelengkapan atribut sesuai dengan jenjang sekolah (SD, SMP, atau SMA).</li>
                    <li>Pilih kancing yang terpasang kuat agar tidak mudah lepas saat anak aktif bergerak.</li>
                  </ul>
                </div>

                <div className="rounded-xl bg-white pt-7.5 pb-6 px-4 sm:px-7.5 my-7.5">
                  <p className="italic text-dark text-center">
                    "Kenyamanan anak dalam berpakaian di sekolah adalah investasi kecil yang berdampak besar pada semangat belajar mereka setiap hari."
                  </p>

                  <a
                    href="#"
                    className="flex items-center justify-center gap-3 mt-5.5"
                  >
                    <div className="flex w-12 h-12 rounded-full overflow-hidden">
                      <Image
                        src="/images/users/user-04.jpg"
                        alt="user"
                        width={48}
                        height={48}
                      />
                    </div>

                    <div>
                      <h4 className="text-dark text-custom-sm">Budi Santoso</h4>
                      <p className="text-custom-xs">Ahli Tekstil & Orang Tua</p>
                    </div>
                  </a>
                </div>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Perawatan seragam juga tidak boleh diabaikan. Untuk menjaga warna seragam tetap cerah, hindari penggunaan pemutih secara berlebihan dan jemurlah di tempat yang teduh (tidak terkena sinar matahari langsung). Menyetrika dengan suhu yang tepat juga membantu serat kain tetap kuat dan tidak mudah rapuh.
                </p>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Di Toko Seragam Sekolah kami, kami menyediakan berbagai pilihan seragam mulai dari tingkat SD, SMP, hingga SMA dengan standar kualitas terbaik. Setiap produk kami dirancang khusus untuk menghadapi aktivitas sekolah yang padat dengan tetap mengedepankan aspek ergonomis dan estetika.
                </p>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Kami memahami bahwa setiap sekolah mungkin memiliki detail seragam yang berbeda, seperti motif batik khusus atau atribut pramuka yang spesifik. Oleh karena itu, we juga menerima pesanan khusus untuk memenuhi kebutuhan seragam institusi atau sekolah Anda dengan proses produksi yang cepat dan hasil yang memuaskan.
                </p>

                <p className="mb-8 text-base lg:text-lg leading-relaxed text-[#212121]">
                  Segera penuhi kebutuhan seragam sekolah putra-putri Anda bersama kami. Nikmati berbagai promo menarik dan kemudahan berbelanja online melalui platform kami yang aman dan terpercaya. Jadikan momen kembali ke sekolah sebagai awal yang penuh semangat dengan seragam baru yang berkualitas!
                </p>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-10 mt-16 pt-10 border-t border-gray-3">
              <div className="flex flex-wrap items-center gap-5">
                <p>Tag Populer :</p>

                <ul className="flex flex-wrap items-center gap-3.5">
                  <li>
                    <Link
                      className="inline-flex hover:text-white border border-gray-3 bg-white py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Seragam SD"
                    >
                      Seragam SD
                    </Link>
                  </li>

                  <li>
                    <Link
                      className="inline-flex hover:text-white border border-gray-3 bg-white py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Seragam SMP"
                    >
                      Seragam SMP
                    </Link>
                  </li>

                  <li>
                    <Link
                      className="inline-flex hover:text-white border border-gray-3 bg-white py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Seragam SMA"
                    >
                      Seragam SMA
                    </Link>
                  </li>
                </ul>
              </div>

              {/* <!-- Social Links start --> */}
              <BlogShareButtons title={blog.title} />
              {/* <!-- Social Links end --> */}
            </div>

            <div className="mt-12 p-6 rounded-xl bg-gray-1 border border-gray-3">
              <h2 className="text-lg sm:text-xl font-bold text-dark mb-4">
                Belanja Seragam Sekolah Berdasarkan Kategori
              </h2>
              <div className="flex flex-wrap gap-2.5">
                {CATEGORY_QUICK_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="inline-flex items-center px-4 py-2 rounded-md border border-gray-3 bg-white text-sm font-medium text-dark hover:border-blue hover:text-blue transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            {relatedBlogs.length > 0 && (
              <div className="mt-12">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <h2 className="text-xl sm:text-2xl font-bold text-dark">
                    Artikel Terkait
                  </h2>
                  <Link
                    href="/blogs/seragamsekolah"
                    className="text-sm font-semibold text-blue hover:underline"
                  >
                    Lihat Semua Artikel
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {relatedBlogs.map((item) => (
                    <BlogItemCard key={item.id ?? item.slug} blog={item} headingAs="h3" compact />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
    </>
  );
};

export default BlogDetails;
