import React from "react";
import Breadcrumb from "@/components/Common/Breadcrumb";
import BlogSkeleton from "@/components/Common/BlogSkeleton";
import Skeleton from "@/components/Common/Skeleton";

export default function Loading() {
  return (
    <>
      <Breadcrumb title="Blog" pages={["blog"]} headingAs="p" />
      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-20 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div className="flex items-center gap-4 mb-10">
            <Skeleton className="w-24 h-5 shrink-0" variant="text" />
            <div className="flex gap-3 overflow-hidden py-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="w-28 h-9 rounded-md shrink-0" />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-10 gap-x-7.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i}>
                <BlogSkeleton />
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
