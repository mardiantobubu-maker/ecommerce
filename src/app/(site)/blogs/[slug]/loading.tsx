import React from "react";
import Breadcrumb from "@/components/Common/Breadcrumb";
import Skeleton from "@/components/Common/Skeleton";

export default function Loading() {
  return (
    <>
      <Breadcrumb title="Detail Blog" pages={["detail blog"]} headingAs="p" />
      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-20 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <Skeleton className="w-full h-[260px] sm:h-[400px] lg:h-[477px] rounded-[10px] mb-7.5" />

          <div className="flex items-center gap-3 mb-6">
            <Skeleton className="w-24 h-4" variant="text" />
            <span className="block w-px h-4 bg-gray-4" />
            <Skeleton className="w-20 h-4" variant="text" />
            <span className="block w-px h-4 bg-gray-4" />
            <Skeleton className="w-32 h-5 rounded-full" />
          </div>

          <div className="space-y-3 mb-10">
            <Skeleton className="w-full h-9" variant="text" />
            <Skeleton className="w-3/4 h-9" variant="text" />
          </div>

          <div className="space-y-4">
            <Skeleton className="w-full h-5" variant="text" />
            <Skeleton className="w-full h-5" variant="text" />
            <Skeleton className="w-5/6 h-5" variant="text" />
            <Skeleton className="w-full h-5" variant="text" />
            <Skeleton className="w-2/3 h-5" variant="text" />
          </div>
        </div>
      </section>
    </>
  );
}
