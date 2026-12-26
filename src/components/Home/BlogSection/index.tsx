"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import BlogItem from "@/components/Blog/BlogItem";
import BlogSkeleton from "@/components/Common/BlogSkeleton";
import { supabase } from "@/lib/supabase";
import type { BlogItem as BlogItemType } from "@/types/blogItem";

const BlogSection = ({ initialBlogs }: { initialBlogs?: BlogItemType[] }) => {
  const sliderRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ isDown: false, startX: 0, scrollLeft: 0, moved: false });
  const [blogs, setBlogs] = useState<BlogItemType[]>(initialBlogs || []);
  const [loading, setLoading] = useState(!initialBlogs || initialBlogs.length === 0);

  useEffect(() => {
    // Skip redundant client-side fetch & realtime channel when SSR already provided blogs
    if (initialBlogs && initialBlogs.length > 0) return;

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
  }, [initialBlogs]);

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
          <div
            ref={sliderRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            onClickCapture={handleClickCapture}
            className="flex gap-4 sm:gap-5 lg:gap-6 overflow-x-auto no-scrollbar snap-x snap-mandatory cursor-grab active:cursor-grabbing select-none pb-4"
          >
            {blogs.map((blog, idx) => (
              <div
                key={blog.id ?? idx}
                className="w-[81%] sm:w-[44%] lg:w-[30.5%] xl:w-[29.6%] shrink-0 snap-start flex"
              >
                <div className="w-full h-full">
                  <BlogItem
                    blog={blog}
                    priority={false}
                    headingAs="h3"
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default BlogSection;
