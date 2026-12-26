import React, { Suspense } from "react";
import Checkout from "@/components/Checkout";

import { Metadata } from "next";
export const metadata: Metadata = {
  title: "Pembayaran",
  description: "Selesaikan pesanan seragam sekolah Anda dengan aman.",
  robots: { index: false, follow: false },
};

const CheckoutPage = () => {
  return (
    <main>
      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-[60vh] bg-white">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue"></div>
          </div>
        }
      >
        <Checkout />
      </Suspense>
    </main>
  );
};

export default CheckoutPage;
