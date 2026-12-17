"use client";
import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
const Categories = dynamic(() => import("./Categories"), { ssr: true });
const NewArrival = dynamic(() => import("./NewArrivals"), { ssr: true });
const BestSeller = dynamic(() => import("./BestSeller"), { ssr: true });
const PromoBanner = dynamic(() => import("./PromoBanner"), { ssr: false });
const CounDown = dynamic(() => import("./Countdown"), { ssr: false });
const Testimonials = dynamic(() => import("./Testimonials"), { ssr: false });



const Home = ({ initialCategories, initialBestSellers, initialNewArrivals }: any) => {
  return (
    <main>
      <Categories initialCategories={initialCategories} />
      <NewArrival initialNewArrivals={initialNewArrivals} />
      <PromoBanner />
      <BestSeller initialBestSellers={initialBestSellers} />
      <CounDown />
      <Testimonials />

      <section className="pb-12 lg:pb-16 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div className="rounded-xl border border-gray-3 bg-gray-1/60 p-6 sm:p-8">
            <h1 className="font-bold text-dark text-lg sm:text-xl mb-3">
              Pusat Seragam Sekolah &amp; Grosir Sekolah SD, SMP, SMA Langsung Konveksi
            </h1>
            <p className="text-sm sm:text-base text-dark-4 leading-relaxed mb-4">
              SeragamGrosir adalah pusat{" "}
              <Link href="/seragamsekolah" className="text-blue font-semibold hover:underline">
                seragam sekolah
              </Link>{" "}
              dan{" "}
              <Link href="/seragamsekolah" className="text-blue font-semibold hover:underline">
                grosir sekolah
              </Link>{" "}
              tangan pertama yang menyediakan kebutuhan{" "}
              <Link href="/seragam-sd" className="text-blue font-semibold hover:underline">
                grosir sekolah SD
              </Link>{" "}
              (putih merah),{" "}
              <Link href="/seragam-smp" className="text-blue font-semibold hover:underline">
                grosir sekolah SMP
              </Link>{" "}
              (putih biru), hingga{" "}
              <Link href="/seragam-sma" className="text-blue font-semibold hover:underline">
                grosir sekolah SMA
              </Link>{" "}
              (putih abu-abu),{" "}
              <Link href="/seragam-pramuka" className="text-blue font-semibold hover:underline">
                seragam pramuka
              </Link>
              ,{" "}
              <Link href="/seragam-batik" className="text-blue font-semibold hover:underline">
                seragam batik sekolah
              </Link>
              , dan{" "}
              <Link href="/aksesoris" className="text-blue font-semibold hover:underline">
                aksesoris sekolah
              </Link>{" "}
              dengan harga kodian langsung dari pabrik konveksi.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/seragamsekolah" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Seragam Sekolah
              </Link>
              <Link href="/seragamsekolah" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Grosir Sekolah Lengkap
              </Link>
              <Link href="/seragam-sd" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Grosir Sekolah SD
              </Link>
              <Link href="/seragam-smp" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Grosir Sekolah SMP
              </Link>
              <Link href="/seragam-sma" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Grosir Sekolah SMA
              </Link>
              <Link href="/seragam-pramuka" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Seragam Pramuka
              </Link>
              <Link href="/seragam-batik" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Seragam Batik
              </Link>
              <Link href="/blogs/seragamsekolah" className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-3 text-dark hover:border-blue hover:text-blue transition-colors">
                Panduan Seragam Sekolah
              </Link>
            </div>
          </div>
        </div>
      </section>

    </main>
  );
};

export default Home;
