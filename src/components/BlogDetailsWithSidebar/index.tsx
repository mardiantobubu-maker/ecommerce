"use client";
import type { BlogItem } from "@/types/blogItem";
import Breadcrumb from "../Common/Breadcrumb";
import SearchForm from "../Blog/SearchForm";
import LatestPosts from "../Blog/LatestPosts";
import LatestProducts from "../Blog/LatestProducts";
import blogData from "../BlogGrid/blogData";
import Image from "next/image";
import Link from "next/link";
import shopData from "../Shop/shopData"; 
import Categories from "../Blog/Categories";
import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import BlogShareButtons from "../Blog/BlogShareButtons";
import { normalizeImageSrc } from "@/lib/image-url";

const BlogDetailsWithSidebar = ({ blog }: { blog: BlogItem }) => {
  const [currentViews, setCurrentViews] = useState(blog.views || 0);

  useEffect(() => {
    let isMounted = true;

    // 1. Increment view count
    if (blog.id) {
      supabase.from('blogs')
        .update({ views: (blog.views || 0) + 1 })
        .eq('id', blog.id)
        .then(({ error }) => {
          if (error) console.error("Error updating views:", error.message);
        });

      // 2. Subscribe to realtime changes
      const channel = supabase
        .channel(`blog-views-sidebar-${blog.id}-v2`)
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
        .subscribe();

      return () => {
        isMounted = false;
        supabase.removeChannel(channel);
      };
    }
    return () => { isMounted = false; };
  }, [blog.id]);

  return (
    <>
      <Breadcrumb
        title={blog.title}
        pages={["detail blog", blog.slug]}
      />
      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-20 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div className="flex flex-col lg:flex-row gap-7.5 xl:gap-12.5">
            {/* <!-- blog details --> */}
            <div className="lg:max-w-[750px] w-full">
              <div className="rounded-[10px] overflow-hidden mb-7.5">
                <Image
                  className="rounded-[10px] w-full object-cover max-h-[450px]"
                  src={normalizeImageSrc(blog.img || (blog as any).image_url, "/images/products/terbaru-seragam-sd.webp")}
                  alt={blog.title}
                  width={750}
                  height={477}
                />
              </div>

              <div>
                <span className="flex items-center gap-3 mb-4">
                  <a href="#" className="ease-out duration-200 hover:text-blue">
                    {blog.date}
                  </a>

                  {/* <!-- divider -`-> */}
                  <span className="block w-px h-4 bg-gray-4"></span>

                  <a href="#" className="ease-out duration-200 hover:text-blue">
                    {currentViews} Dilihat
                  </a>
                </span>

                <h2 className="font-medium text-dark text-xl lg:text-2xl xl:text-custom-4xl mb-4">
                  Panduan Lengkap Memilih Ukuran Seragam yang Pas untuk Anak
                </h2>

                {blog.content ? (
                  <div
                    className="blog-content-dynamic"
                    dangerouslySetInnerHTML={{ __html: blog.content }}
                  />
                ) : (
                  <>
                    <p className="mb-6">
                      Memilih ukuran seragam sekolah yang tepat sangat penting untuk kenyamanan anak Anda selama beraktivitas di sekolah. Seragam yang terlalu sempit akan membatasi gerak, sementara yang terlalu besar akan terlihat tidak rapi.
                    </p>

                    <p className="mb-6">
                      Nunc faucibus libero sem, quis placerat nisl pellentesque
                      eget. Morbi porta velit ut leo sollicitudin, a faucibus purus
                      faucibus. Maecenas mollis dui nec metus euismod, sed aliquam
                      risus luctus.
                    </p>

                    <p>
                      Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                      do eiusmod tempor incididunt ut labore et dolore magna aliqua.
                      Quis enim lobortis scelerisque fermentum. Neque sodales ut
                      etiam sit amet. Ligula ullamcorper malesuada proin libero nunc
                      consequat interdum varius. Quam pellentesque nec nam aliquam
                      sem et tortor consequat.
                    </p>

                    <div className="mt-7.5">
                      <h3 className="font-medium text-dark text-lg xl:text-[26px] xl:leading-[34px] mb-6">
                        Langkah Mengukur Badan untuk Seragam:
                      </h3>

                      <ul className="list-disc pl-6">
                        <li>Ukur lebar bahu dari ujung bahu kanan ke kiri.</li>
                        <li>Ukur lingkar dada dengan memberi sedikit kelonggaran (sekitar 4-6 cm).</li>
                        <li>
                          Pastikan panjang baju menutupi pinggul dengan sempurna.
                        </li>
                        <li>Ukur panjang celana atau rok dari pinggang hingga mata kaki.</li>
                      </ul>
                    </div>

                    <div className="rounded-xl bg-white pt-7.5 pb-6 px-4 sm:px-7.5 my-7.5">
                      <p className="italic text-dark text-center">
                        ‘‘Lorem ipsum dolor sit amet, consectetur adipiscing elit,
                        sed do eiusmod incididunt utionals labore et dolore magna
                        aliqua quis fermentum,,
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
                          <h4 className="text-dark text-custom-sm">Jhon Drineo</h4>
                          <p className="text-custom-xs">Entroprenor</p>
                        </div>
                      </a>
                    </div>

                    <p className="mb-6">
                      Setelah mendapatkan ukuran yang tepat, jangan lupa untuk mencocokkannya dengan tabel ukuran (size chart) yang kami sediakan di setiap halaman produk. Mengingat anak-anak tumbuh dengan sangat cepat, memilih satu ukuran di atas ukuran pas sering kali menjadi keputusan yang bijak agar seragam bisa bertahan lebih dari satu tahun ajaran.
                    </p>

                    <p className="mb-6">
                      Di Toko Seragam Sekolah, kami menyediakan layanan penukaran ukuran jika seragam yang Anda beli ternyata kurang pas. Kenyamanan putra-putri Anda adalah prioritas kami. Pastikan mereka merasa percaya diri dengan pakaian yang pas saat menuntut ilmu.
                    </p>

                    <p className="mb-6">
                      Kami juga menyediakan panduan video singkat di kanal YouTube kami untuk membantu Anda melakukan pengukuran di rumah tanpa perlu bantuan penjahit profesional. Cukup gunakan pita ukur biasa dan ikuti instruksi yang kami berikan.
                    </p>

                    <p>
                      Dapatkan seragam dengan ukuran yang sempurna hanya di Toko Seragam Sekolah. Kami menjamin kualitas bahan yang nyaman digunakan sepanjang hari, sehingga anak Anda tetap fokus belajar tanpa merasa terganggu oleh pakaian yang tidak pas.
                    </p>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-10 mt-10">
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
              </div>
            </div>

            {/* <!-- blog sidebar --> */}
            <div className="lg:max-w-[370px] w-full">
              {/* <!-- search box --> */}
              <SearchForm />

              {/* <!-- Recent Posts box --> */}
              <LatestPosts blogs={blogData} />

              {/* <!-- Latest Products box --> */}
              <LatestProducts products={shopData} />

              {/* <!-- Popular Category box --> */}
              <Categories />

              {/* <!-- Tags box --> */}
              <div className="shadow-1 bg-white rounded-xl mt-7.5">
                <div className="px-4 sm:px-6 py-4.5 border-b border-gray-3">
                  <h2 className="font-medium text-lg text-dark">Tag</h2>
                </div>

                <div className="p-4 sm:p-6">
                  <div className="flex flex-wrap gap-3.5">
                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Kemeja"
                    >
                      Kemeja
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Celana"
                    >
                      Celana
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Rok"
                    >
                      Rok
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Dasi"
                    >
                      Dasi
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Topi"
                    >
                      Topi
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Batik"
                    >
                      Batik
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Pramuka"
                    >
                      Pramuka
                    </Link>

                    <Link
                      className="inline-flex hover:text-white border border-gray-3 py-2 px-4 rounded-md ease-out duration-200 hover:bg-blue hover:border-blue"
                      href="/blogs/seragamsekolah?tag=Olahraga"
                    >
                      Olahraga
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default BlogDetailsWithSidebar;
