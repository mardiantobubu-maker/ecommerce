"use client";
import { useRef, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import CategorySkeleton from "@/components/Common/CategorySkeleton";

import SingleItem from "./SingleItem";
import { CATEGORIES } from "@/utils/constants";
import { normalizeImageSrc } from "@/lib/image-url";

const Categories = ({ initialCategories }: { initialCategories?: any[] }) => {
  const sliderRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ isDown: false, startX: 0, scrollLeft: 0, moved: false });
  const [categories, setCategories] = useState<any[]>(initialCategories || []);
  const [loading, setLoading] = useState(!initialCategories || initialCategories.length === 0);

  useEffect(() => {
    if (initialCategories && initialCategories.length > 0) return;
    const fetchCategories = async () => {
      const { data: dbData } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true });

      if (dbData) {
        // Map and filter based on our valid CATEGORIES list
        const validNames = [...CATEGORIES.map(c => c.toLowerCase()), "aksesoris"];
          
        const filteredData = dbData.filter(cat => validNames.includes(cat.name.trim().toLowerCase()));
        
        const normalizeSortName = (name: string) =>
          name.trim().toLowerCase() === "aksesoris" ? "Aksesori" : name.trim();

        const mappedData = filteredData.map(cat => ({
          id: cat.id,
          title: cat.name.trim(),
          img: normalizeImageSrc(cat.image_url, `https://placehold.co/200x200/3C50E0/FFF?text=${encodeURIComponent(cat.name)}`)
        })).sort((a, b) => CATEGORIES.indexOf(normalizeSortName(a.title)) - CATEGORIES.indexOf(normalizeSortName(b.title)));
        
        setCategories(mappedData);
      }
      setLoading(false);
    };

    fetchCategories();
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!sliderRef.current) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX - sliderRef.current.offsetLeft,
      scrollLeft: sliderRef.current.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragState.current.isDown || !sliderRef.current) return;
    const x = e.pageX - sliderRef.current.offsetLeft;
    const walk = x - dragState.current.startX;
    if (Math.abs(walk) > 5) dragState.current.moved = true;
    sliderRef.current.scrollLeft = dragState.current.scrollLeft - walk;
  };

  const handleMouseUpOrLeave = () => {
    dragState.current.isDown = false;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragState.current.moved = false;
    }
  };



  return (
    <section className="mt-0 pt-4 lg:pt-6 xl:pt-8">
      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0 pb-4 lg:pb-15 overflow-x-hidden">
        <div className="swiper categories-carousel common-carousel">
          {/* <!-- section title --> */}
          <div className="mb-4 lg:mb-10 flex items-center justify-between">
            <div>
              <span className="flex items-center gap-2.5 font-medium text-dark mb-1.5">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <g clipPath="url(#clip0_834_7356)">
                    <path
                      d="M3.94024 13.4474C2.6523 12.1595 2.00832 11.5155 1.7687 10.68C1.52908 9.84449 1.73387 8.9571 2.14343 7.18231L2.37962 6.15883C2.72419 4.66569 2.89648 3.91912 3.40771 3.40789C3.91894 2.89666 4.66551 2.72437 6.15865 2.3798L7.18213 2.14361C8.95692 1.73405 9.84431 1.52927 10.6798 1.76889C11.5153 2.00851 12.1593 2.65248 13.4472 3.94042L14.9719 5.46512C17.2128 7.70594 18.3332 8.82635 18.3332 10.2186C18.3332 11.6109 17.2128 12.7313 14.9719 14.9721C12.7311 17.2129 11.6107 18.3334 10.2184 18.3334C8.82617 18.3334 7.70576 17.2129 5.46494 14.9721L3.94024 13.4474Z"
                      stroke="#3C50E0"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx="7.17245"
                      cy="7.39917"
                      r="1.66667"
                      transform="rotate(-45 7.17245 7.39917)"
                      stroke="#3C50E0"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M9.61837 15.4164L15.4342 9.6004"
                      stroke="#3C50E0"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </g>
                  <defs>
                    <clipPath id="clip0_834_7356">
                      <rect width="20" height="20" fill="white" />
                    </clipPath>
                  </defs>
                </svg>
                Kategori
              </span>
              <h2 className="font-semibold text-[20px] xl:text-heading-5 text-dark">
                Telusuri Kategori
              </h2>
            </div>

            <Link
              href="/seragamsekolah"
              className="inline-flex font-medium text-custom-sm py-2.5 px-7 rounded-md border-gray-3 border bg-gray-1 text-dark ease-out duration-200 hover:bg-blue hover:text-white hover:border-blue whitespace-nowrap shrink-0"
            >
              Lihat Semua
            </Link>
          </div>

          <div 
            ref={sliderRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            onClickCapture={handleClickCapture}
            className="flex gap-4 md:gap-8 lg:gap-14 xl:gap-20 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-4 cursor-grab active:cursor-grabbing select-none"
          >
            {loading ? (
              Array(6).fill(0).map((_, i) => (
                <div key={i} className="min-w-[140px] md:min-w-[160px] lg:min-w-[180px] flex-shrink-0 snap-start">
                  <CategorySkeleton />
                </div>
              ))
            ) : (
              categories.map((item, key) => (
                <div key={key} className="min-w-[140px] md:min-w-[160px] lg:min-w-[180px] flex-shrink-0 snap-start">
                  <SingleItem item={item} isPriority={key < 2} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Categories;
