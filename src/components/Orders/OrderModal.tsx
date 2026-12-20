import React, { useEffect } from "react";
import OrderDetails from "./OrderDetails";
import EditOrder from "./EditOrder";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";

const OrderModal = ({ showDetails, showEdit, toggleModal, order }: any) => {
  const isOpen = Boolean(showDetails || showEdit);
  const status = String(order?.status || "").toLowerCase();
  const isPaymentProofMode = status === "pending" || status === "on-hold";
  useLockBodyScroll(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggleModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, toggleModal]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#000]/50 backdrop-blur-[2px] p-3 sm:p-6 overscroll-contain"
      onClick={() => toggleModal(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="shadow-7 relative w-full max-w-[600px] max-h-[90dvh] rounded-[16px] bg-white flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-gray-2 shrink-0 bg-white">
          <h3 className="text-base sm:text-lg font-bold text-dark">
            {showDetails
              ? isPaymentProofMode
                ? "Bukti Pembayaran"
                : "Detail Transaksi"
              : "Edit Pesanan"}
          </h3>
          <button
            type="button"
            onClick={() => toggleModal(false)}
            aria-label="Tutup modal"
            className="text-body flex h-9 w-9 items-center justify-center rounded-full bg-gray-1 hover:bg-gray-2 hover:text-dark transition-colors"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 25 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12.9983 10.586L17.9483 5.63603L19.3623 7.05003L14.4123 12L19.3623 16.95L17.9483 18.364L12.9983 13.414L8.04828 18.364L6.63428 16.95L11.5843 12L6.63428 7.05003L8.04828 5.63603L12.9983 10.586Z"
                fill="currentColor"
              ></path>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {showDetails && <OrderDetails orderItem={order} toggleModal={toggleModal} />}

          {showEdit && <EditOrder order={order} toggleModal={toggleModal} />}
        </div>
      </div>
    </div>
  );
};

export default OrderModal;
