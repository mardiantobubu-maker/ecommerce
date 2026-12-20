"use client";
import React, { useState } from "react";
import toast from "react-hot-toast";

export const BANK_TRANSFER_ACCOUNT = {
  bank: "BCA",
  accountName: "Ahmad Rizky Riansyah",
  accountNumber: "2290699609",
};

interface BankTransferInfoProps {
  compact?: boolean;
}

export default function BankTransferInfo({ compact = false }: BankTransferInfoProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(BANK_TRANSFER_ACCOUNT.accountNumber)
        .then(() => {
          setCopied(true);
          toast.success("Nomor rekening BCA disalin!");
          setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => {
          toast.error("Gagal menyalin nomor rekening");
        });
    }
  };

  return (
    <div
      className={`rounded-xl border border-blue/20 bg-white ${
        compact ? "p-3.5" : "p-4"
      }`}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <span className="inline-block text-[11px] font-black uppercase tracking-wider text-blue bg-blue/10 px-2.5 py-0.5 rounded-full mb-1.5">
            Rekening Transfer ({BANK_TRANSFER_ACCOUNT.bank})
          </span>
          <p className="text-sm font-bold text-dark">
            {BANK_TRANSFER_ACCOUNT.accountName}
          </p>
          <p className="text-base sm:text-lg font-black tracking-wide text-blue mt-0.5 select-all">
            {BANK_TRANSFER_ACCOUNT.accountNumber}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue/10 text-blue hover:bg-blue hover:text-white text-xs font-bold transition-all active:scale-95 shrink-0"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          {copied ? "Tersalin" : "Salin Rekening"}
        </button>
      </div>
    </div>
  );
}
