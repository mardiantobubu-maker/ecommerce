import React from "react";
import Skeleton from "@/components/Common/Skeleton";

export default function Loading() {
  return (
    <>
      {/* Mobile Spacer matching Breadcrumb */}
      <div className="block sm:hidden h-[165px] bg-white" />

      {/* Desktop Breadcrumb skeleton matching Breadcrumb */}
      <div className="hidden sm:block overflow-hidden bg-white border-b border-gray-3 pt-[170px] px-0 pb-[16px] sm:pt-[85px] lg:pt-[95px] xl:pt-[165px]">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0 py-2.5 xl:py-10 flex items-center justify-between gap-3">
          <Skeleton className="w-40 h-8" variant="text" />
          <Skeleton className="w-44 h-5" variant="text" />
        </div>
      </div>

      <section className="overflow-hidden mt-0 pt-[10px] pb-12 lg:pb-16 lg:pt-8 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div className="flex flex-col lg:flex-row gap-8 xl:gap-15 items-stretch">
            {/* Left: Gallery skeleton */}
            <div className="w-full lg:w-1/2 flex flex-col">
              <div className="flex-1 bg-white rounded-2xl shadow-xl p-4 sm:p-8 flex items-center justify-center border border-gray-3 min-h-[300px] sm:min-h-[500px]">
                <Skeleton className="w-full h-[260px] sm:h-[420px] rounded-xl" />
              </div>
            </div>

            {/* Right: Product summary skeleton */}
            <div className="w-full lg:w-1/2">
              <div className="bg-white rounded-2xl shadow-xl border border-gray-3 p-6 sm:p-10 space-y-6 h-full">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-24 h-6 rounded-full" />
                  <Skeleton className="w-28 h-5" variant="text" />
                </div>
                <div className="space-y-3">
                  <Skeleton className="w-full h-8" variant="text" />
                  <Skeleton className="w-3/4 h-8" variant="text" />
                </div>
                <div className="space-y-2 pt-2">
                  <Skeleton className="w-1/2 h-10" variant="text" />
                  <Skeleton className="w-1/3 h-5" variant="text" />
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Skeleton className="w-20 h-9 rounded-lg" />
                  <Skeleton className="w-20 h-9 rounded-lg" />
                  <Skeleton className="w-20 h-9 rounded-lg" />
                </div>
                <div className="space-y-2 pt-4">
                  <Skeleton className="w-full h-4" variant="text" />
                  <Skeleton className="w-5/6 h-4" variant="text" />
                  <Skeleton className="w-2/3 h-4" variant="text" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom desktop grid skeleton */}
          <div className="hidden lg:grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8 lg:mt-12 items-start">
            <Skeleton className="w-full h-[300px] rounded-2xl" />
            <Skeleton className="w-full h-[300px] rounded-2xl" />
          </div>
        </div>
      </section>
    </>
  );
}
