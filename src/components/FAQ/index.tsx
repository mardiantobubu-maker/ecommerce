"use client";
import React, { useState } from "react";
import Breadcrumb from "../Common/Breadcrumb";
import SupportSidebar from "../SupportSidebar";
import { FAQ_ITEMS } from "@/lib/faq-data";

const FAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <>
      <Breadcrumb title={"FAQ"} pages={["faq"]} />
      <section className="overflow-hidden mt-0 pt-[10px] pb-10 lg:py-20 bg-white">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-8 xl:px-6 2xl:px-0">
          <div className="flex flex-col xl:flex-row gap-7.5">
            {/* Sidebar */}
            <SupportSidebar />

            {/* Content Area */}
            <div className="flex-1 bg-white rounded-xl shadow-1 p-6 sm:p-10 xl:p-15">
              <div className="text-center mb-12">
                <h2 className="text-2xl font-bold text-dark mb-3">Pertanyaan yang Sering Diajukan</h2>
                <p className="text-[#212121]">Temukan jawaban untuk pertanyaan umum tentang produk dan layanan kami.</p>
              </div>

              <div className="space-y-4">
                {FAQ_ITEMS.map((faq, index) => (
                  <div key={index} className="bg-white rounded-xl shadow-1 overflow-hidden border border-gray-3">
                    <button
                      onClick={() => toggleFaq(index)}
                      className="w-full flex items-center justify-between p-5 sm:p-6 text-left hover:bg-gray-1 transition-colors duration-200"
                    >
                      <span className="font-medium text-dark pr-4">{faq.question}</span>
                      <span className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${openIndex === index ? "bg-blue text-white rotate-180" : "bg-gray-2 text-dark-4"}`}>
                        <svg width="12" height="8" viewBox="0 0 12 8" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    </button>
                    <div className={`overflow-hidden transition-all duration-300 ${openIndex === index ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                      <div className="px-5 sm:px-6 pb-5 sm:pb-6">
                        <p className="text-[#212121] leading-relaxed text-sm sm:text-base">{faq.answer}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-12 p-6 bg-blue/5 rounded-xl border border-blue/10 text-center">
                <h3 className="text-lg font-semibold text-dark mb-3">Masih punya pertanyaan?</h3>
                <p className="text-[#212121] mb-5">Tim kami siap membantu Anda.</p>
                <a href="/contact" className="inline-flex font-medium text-white bg-blue py-3 px-7 rounded-md ease-out duration-200 hover:bg-blue-dark">
                  Hubungi Kami
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default FAQ;
