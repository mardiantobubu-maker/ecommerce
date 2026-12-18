"use client";
import React from "react";
import dynamic from "next/dynamic";
const Categories = dynamic(() => import("./Categories"), { ssr: true });
const BlogSection = dynamic(() => import("./BlogSection"), { ssr: true });
const NewArrival = dynamic(() => import("./NewArrivals"), { ssr: true });
const CounDown = dynamic(() => import("./Countdown"), { ssr: false });
const Testimonials = dynamic(() => import("./Testimonials"), { ssr: false });



const Home = ({
  initialCategories,
  initialBestSellers,
  initialNewArrivals,
  initialCatalogProducts,
  initialBlogs,
}: any) => {
  return (
    <main>
      <Categories initialCategories={initialCategories} />
      <BlogSection initialBlogs={initialBlogs} />
      <NewArrival
        initialNewArrivals={initialNewArrivals}
        initialBestSellers={initialBestSellers}
        initialCatalogProducts={initialCatalogProducts}
      />
      <CounDown />
      <Testimonials />

    </main>
  );
};

export default Home;
