"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import BlogItem from "@/components/Blog/BlogItem";
import BlogSkeleton from "@/components/Common/BlogSkeleton";
import { supabase } from "@/lib/supabase";
import type { BlogItem as BlogItemType } from "@/types/blogItem";

const BlogSection = ({ initialBlogs }: { initialBlogs?: BlogItemType[] }) => {
  const [blogs, setBlogs] = useState<BlogItemType[]>(initialBlogs || []);
  const [loading, setLoading] = useState(!initialBlogs || initialBlogs.length === 0);

  useEffect(() => {
    let isMounted = true;
    const fetchBlogsSafe = async () => {
      const { data } = await supabase
        .from("blogs")
        .select("id, title, slug, category, date, views, img, created_at")
        .order("created_at", { ascending: false })
        .limit(8);

      if (!isMounted) return;
      if (data) setBlogs(data);
      setLoading(false);
    };

    fetchBlogsSafe();

    const channel = supabase
      .channel("home-blogs-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "blogs" },
        () => {
          if (isMounted) fetchBlogsSafe();
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  if (!loading && blogs.length === 0) return null;

  return (
    <section className="mt-0 pt-4 lg:pt-8 pb-2">
      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <span className="flex items-center gap-2 font-medium text-dark mb-1.5 text-sm sm:text-base">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
                  stroke="#3C50E0"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
                  stroke="#3C50E0"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Artikel &amp; Panduan
            </span>
            <h2 className="font-semibold text-xl xl:text-heading-5 text-dark">
              Blog Seragam
            </h2>
          </div>

          <Link
            href="/blogs/seragamsekolah"
            prefetch={true}
            className="inline-flex font-medium text-custom-sm py-2.5 px-7 rounded-md border-gray-3 border bg-gray-1 text-dark ease-out duration-200 hover:bg-blue hover:text-white hover:border-blue whitespace-nowrap shrink-0"
          >
            Lihat Semua
          </Link>
        </div>

        {loading ? (
          <div className="flex gap-4 sm:gap-6 overflow-hidden pb-4">
            {Array(4)
                .fill(0)
                .map((_, i) => (
                  <div
                    key={i}
                    className="w-[80%] sm:w-[46%] lg:w-[31%] flex-shrink-0"
                  >
                    <BlogSkeleton />
                  </div>
                ))}
          </div>
        ) : (
          <Swiper
            slidesPerView={1.2}
            spaceBetween={16}
            grabCursor
            breakpoints={{
              640: { slidesPerView: 2.2, spaceBetween: 20 },
              1024: { slidesPerView: 3.15, spaceBetween: 24 },
              1280: { slidesPerView: 3.25, spaceBetween: 24 },
            }}
            className="!pb-4"
          >
            {blogs.map((blog, idx) => (
              <SwiperSlide key={blog.id ?? idx} className="!h-auto flex">
                <div className="w-full h-full">
                  <BlogItem
                    blog={blog}
                    priority={false}
                    headingAs="h3"
                    compact
                  />
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        )}
      </div>
    </section>
  );
};

export default BlogSection;
