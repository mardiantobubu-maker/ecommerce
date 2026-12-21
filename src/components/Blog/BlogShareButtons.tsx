"use client";

import React from "react";
import {
  copyUrlWithToast,
  openFacebookShare,
  openWhatsAppShare,
  shareViaNativeOrCopy,
} from "@/lib/share";

interface BlogShareButtonsProps {
  title: string;
}

const BlogShareButtons = ({ title }: BlogShareButtonsProps) => {
  const getCurrentUrl = () =>
    typeof window !== "undefined" ? window.location.href : "";

  const handleNativePlatformShare = (platformLabel: string) => {
    const currentUrl = getCurrentUrl();
    if (!currentUrl) return;
    void shareViaNativeOrCopy({
      title,
      text: `Baca artikel ini: ${title}`,
      url: currentUrl,
      platformLabel,
    });
  };

  const handleFacebookShare = () => {
    const currentUrl = getCurrentUrl();
    if (!currentUrl) return;
    openFacebookShare({
      url: currentUrl,
      quote: `Baca artikel ini di Seragam Sekolah: ${title}`,
    });
  };

  const handleWhatsAppShare = () => {
    const currentUrl = getCurrentUrl();
    if (!currentUrl) return;
    openWhatsAppShare({
      message: `Baca artikel ini di Seragam Sekolah: ${title} - ${currentUrl}`,
    });
  };

  const handleCopyLink = () => {
    const currentUrl = getCurrentUrl();
    if (!currentUrl) return;
    void copyUrlWithToast(currentUrl, "Link berhasil disalin!");
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-dark-4 font-medium">Bagikan :</span>

      {/* Instagram */}
      <button
        type="button"
        onClick={() => handleNativePlatformShare("Instagram")}
        className="flex items-center justify-center w-[35px] h-[35px] rounded-full bg-[#E4405F] ease-in duration-200 hover:bg-opacity-90 cursor-pointer"
        title="Bagikan ke Instagram"
        aria-label="Bagikan ke Instagram"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
        </svg>
      </button>

      {/* TikTok */}
      <button
        type="button"
        onClick={() => handleNativePlatformShare("TikTok")}
        className="flex items-center justify-center w-[35px] h-[35px] rounded-full bg-[#000000] ease-in duration-200 hover:bg-opacity-80 flex-shrink-0 cursor-pointer"
        title="Bagikan ke TikTok"
        aria-label="Bagikan ke TikTok"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="white"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M12.53.02C13.84,0,15.14.01,16.44,0c.08,1.53.63,3.09,1.75,4.17,1.12,1.11,2.7,1.74,4.24,1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.59-1.01V14.5c.03,2.15-.6,4.31-2.01,5.95-1.52,1.76-3.81,2.82-6.12,2.92-2.52.12-5.11-.84-6.84-2.73C-.19,18.6-.88,15.53-.04,12.85c.82-2.61,3-4.75,5.67-5.32,1.09-.23,2.22-.22,3.32.04v4.21c-.7-.2-1.45-.25-2.17-.11-1.25.24-2.38,1.14-2.86,2.32-.47,1.15-.36,2.53.33,3.56.71,1.06,1.95,1.72,3.23,1.71,1.29,0,2.53-.66,3.23-1.73.66-1,1-2.18.99-3.37V0L12.53.02z" />
        </svg>
      </button>

      {/* Facebook */}
      <button
        type="button"
        onClick={handleFacebookShare}
        className="flex items-center justify-center w-[35px] h-[35px] rounded-full bg-[#1877F2] ease-in duration-200 hover:bg-opacity-90 cursor-pointer"
        title="Bagikan ke Facebook"
        aria-label="Bagikan ke Facebook"
      >
        <svg
          width="9"
          height="18"
          viewBox="0 0 9 18"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M8.13643 7H6.78036H6.29605V6.43548V4.68548V4.12097H6.78036H7.79741C8.06378 4.12097 8.28172 3.89516 8.28172 3.55645V0.564516C8.28172 0.254032 8.088 0 7.79741 0H6.02968C4.11665 0 2.78479 1.58064 2.78479 3.92339V6.37903V6.94355H2.30048H0.65382C0.314802 6.94355 0 7.25403 0 7.70564V9.7379C0 10.1331 0.266371 10.5 0.65382 10.5H2.25205H2.73636V11.0645V16.7379C2.73636 17.1331 3.00273 17.5 3.39018 17.5H5.66644C5.81174 17.5 5.93281 17.4153 6.02968 17.3024C6.12654 17.1895 6.19919 16.9919 6.19919 16.8226V11.0927V10.5282H6.70771H7.79741C8.11222 10.5282 8.35437 10.3024 8.4028 9.96371V9.93548V9.90726L8.74182 7.95968C8.76604 7.7621 8.74182 7.53629 8.59653 7.31048C8.54809 7.16935 8.33016 7.02823 8.13643 7Z"
            fill="white"
          />
        </svg>
      </button>

      {/* WhatsApp */}
      <button
        type="button"
        onClick={handleWhatsAppShare}
        className="flex items-center justify-center w-[35px] h-[35px] rounded-full bg-[#25D366] ease-in duration-200 hover:bg-opacity-90 cursor-pointer"
        title="Bagikan ke WhatsApp"
        aria-label="Bagikan ke WhatsApp"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="white"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M12.012 2c-5.508 0-9.987 4.479-9.987 9.987 0 1.763.461 3.479 1.332 5.004l-1.417 5.176 5.302-1.391c1.5 0.814 3.195 1.242 4.922 1.242l0.005 0c5.507 0 9.986-4.479 9.986-9.987 0-2.659-1.036-5.158-2.92-7.042-1.884-1.884-4.383-2.92-7.043-2.92zM12.012 20.25c-1.579 0-3.136-0.421-4.502-1.218l-0.323-0.188-3.149 0.826 0.841-3.072-0.207-0.33c-0.876-1.396-1.339-3.013-1.339-4.679 0-4.839 3.935-8.775 8.778-8.775 2.345 0 4.549 0.913 6.208 2.573s2.573 3.863 2.573 6.208c-0.001 4.84-3.936 8.775-8.778 8.775zM16.141 13.567c-0.226-0.113-1.339-0.661-1.547-0.736s-0.358-0.113-0.509 0.113-0.584 0.736-0.716 0.886-0.264 0.169-0.49 0.056c-0.226-0.113-0.955-0.352-1.819-1.124-0.672-0.599-1.125-1.339-1.257-1.565s-0.014-0.348 0.099-0.461c0.101-0.102 0.226-0.264 0.339-0.396s0.151-0.226 0.226-0.377 0.038-0.283-0.019-0.396-0.509-1.225-0.697-1.678c-0.183-0.442-0.365-0.382-0.509-0.389l-0.433-0.008c-0.151 0-0.396 0.056-0.603 0.283s-0.792 0.773-0.792 1.884 0.811 2.187 0.924 2.338c0.113 0.151 1.595 2.435 3.864 3.412 0.54 0.233 0.961 0.371 1.291 0.475 0.542 0.172 1.035 0.148 1.424 0.09 0.433-0.064 1.339-0.547 1.527-1.075s0.189-0.98 0.132-1.075c-0.056-0.094-0.207-0.151-0.433-0.264z" />
        </svg>
      </button>

      {/* Copy Link */}
      <button
        type="button"
        onClick={handleCopyLink}
        className="flex items-center justify-center w-[35px] h-[35px] rounded-full bg-gray-3 ease-in duration-200 hover:bg-gray-4 cursor-pointer"
        title="Salin Link"
        aria-label="Salin Link"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-dark"
        >
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
        </svg>
      </button>
    </div>
  );
};

export default BlogShareButtons;
