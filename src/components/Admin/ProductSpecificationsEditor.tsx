"use client";
import React, { useMemo, useState } from "react";
import {
  buildProductSeoDetails,
  normalizeSpecifications,
  ProductSpecifications,
} from "@/lib/product-seo";

export interface ProductContextInput {
  title?: string;
  category?: string;
  gender?: string;
  colors?: string[];
  sizes?: string[];
  sleeves?: string[];
  stock?: number;
  price?: number;
  discountedPrice?: number;
}

interface ExtendedDescriptionFieldProps {
  value: string;
  productContext: ProductContextInput;
  onChange: (next: string) => void;
}

export const ExtendedDescriptionField = ({
  value,
  productContext,
  onChange,
}: ExtendedDescriptionFieldProps) => {
  const defaultText = useMemo(
    () =>
      buildProductSeoDetails({
        ...productContext,
        specifications: {},
      }).paragraphs.join("\n\n"),
    [productContext]
  );

  const isCustom = Boolean(value.trim()) && value.trim() !== defaultText.trim();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-dark-4">
            Deskripsi Lengkap / SEO (Tampil di Bawah Deskripsi Utama)
          </label>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              isCustom ? "bg-green/10 text-green" : "bg-gray-2 text-dark-4"
            }`}
          >
            {isCustom ? "Custom DB" : "Default Otomatis"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(defaultText)}
            className="text-xs font-bold text-blue hover:underline"
          >
            Reset Otomatis
          </button>
        </div>
      </div>
      <textarea
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={defaultText}
        className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue text-sm leading-relaxed bg-white"
      />
      <p className="text-[11px] text-dark-4">
        Pisahkan paragraf dengan Enter (baris baru). Jika sama dengan teks default atau dikosongkan, sistem akan memakai teks otomatis berdasarkan nama, varian, harga, dan stok produk.
      </p>
    </div>
  );
};

interface ProductSpecificationsEditorProps {
  specifications: ProductSpecifications;
  productContext: ProductContextInput;
  onChange: (next: ProductSpecifications) => void;
  showPreview?: boolean;
}

const ProductSpecificationsEditor = ({
  specifications,
  productContext,
  onChange,
  showPreview = true,
}: ProductSpecificationsEditorProps) => {
  const [newLabel, setNewLabel] = useState("");
  const [newValue, setNewValue] = useState("");

  const normalizedCurrent = useMemo(
    () => normalizeSpecifications(specifications),
    [specifications]
  );

  // Compute automatic defaults (without custom overrides) for helpful placeholders & live preview
  const defaultSeo = useMemo(
    () =>
      buildProductSeoDetails({
        ...productContext,
        specifications: {},
      }),
    [productContext]
  );

  const previewSeo = useMemo(
    () =>
      buildProductSeoDetails({
        ...productContext,
        specifications: normalizedCurrent,
      }),
    [productContext, normalizedCurrent]
  );

  const primarySpecLabels = useMemo(
    () => defaultSeo.specs.map((r) => r.label),
    [defaultSeo.specs]
  );

  const primaryLabelSet = useMemo(
    () => new Set(primarySpecLabels.map((l) => l.toLowerCase())),
    [primarySpecLabels]
  );

  const extraEntries = useMemo(
    () =>
      Object.entries(specifications || {}).filter(
        ([key]) => !primaryLabelSet.has(key.trim().toLowerCase())
      ),
    [specifications, primaryLabelSet]
  );

  const updateField = (label: string, value: string) => {
    const next = { ...(specifications || {}) };
    if (value.trim() === "") {
      delete next[label];
    } else {
      next[label] = value;
    }
    onChange(next);
  };

  const handleRenameExtraKey = (oldKey: string, nextKey: string) => {
    const entries = Object.entries(specifications || {});
    const next: ProductSpecifications = {};
    for (const [k, v] of entries) {
      if (k === oldKey) {
        next[nextKey] = v;
      } else {
        next[k] = v;
      }
    }
    onChange(next);
  };

  const handleRemoveExtraKey = (keyToRemove: string) => {
    const next = { ...(specifications || {}) };
    delete next[keyToRemove];
    onChange(next);
  };

  const handleAddCustomRow = () => {
    const label = newLabel.trim();
    const value = newValue.trim();
    if (!label || !value) return;
    onChange({
      ...(specifications || {}),
      [label]: value,
    });
    setNewLabel("");
    setNewValue("");
  };

  const handleFillDefaults = () => {
    const filled: ProductSpecifications = { ...(specifications || {}) };
    for (const row of defaultSeo.materialRows) {
      if (!filled[row.label]) {
        filled[row.label] = row.value;
      }
    }
    onChange(filled);
  };

  const handleResetToAuto = () => {
    onChange({});
  };

  return (
    <div className="p-5 sm:p-6 bg-white rounded-xl border border-gray-3 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-2 pb-4">
        <div>
          <h3 className="text-sm font-bold text-dark">
            Informasi Bahan &amp; Spesifikasi Produk
          </h3>
          <p className="text-xs text-dark-4 mt-0.5">
            Kosongkan jika ingin memakai nilai default otomatis, atau isi untuk menyimpan teks khusus ke database.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleFillDefaults}
            className="px-3 py-1.5 rounded-lg bg-blue/10 text-blue text-xs font-bold hover:bg-blue hover:text-white transition-all"
          >
            Isi Default Bahan
          </button>
          <button
            type="button"
            onClick={handleResetToAuto}
            className="px-3 py-1.5 rounded-lg bg-gray-1 text-dark-4 text-xs font-bold hover:bg-gray-3 transition-all"
          >
            Reset Otomatis
          </button>
        </div>
      </div>

      {/* All Default Spec & Material Rows (1-to-1 with Informasi Bahan tab) */}
      <div className="space-y-3.5">
        {defaultSeo.specs.map((row) => (
          <div key={row.label} className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-center">
            <label className="sm:col-span-4 text-sm font-bold text-dark">
              {row.label}
            </label>
            <input
              type="text"
              value={specifications?.[row.label] ?? ""}
              onChange={(e) => updateField(row.label, e.target.value)}
              placeholder={row.value}
              className="sm:col-span-8 p-2.5 border border-gray-3 rounded-md outline-none focus:border-blue text-sm bg-white"
            />
          </div>
        ))}
      </div>

      {/* Custom / Override Specification Rows */}
      <div className="pt-4 border-t border-gray-2 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-dark-4">
            Spesifikasi Tambahan / Override ({extraEntries.length})
          </span>
        </div>

        {extraEntries.length > 0 && (
          <div className="space-y-2.5">
            {extraEntries.map(([label, value], idx) => (
              <div
                key={`${idx}-${label}`}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-gray-1/60 p-2.5 rounded-lg border border-gray-2"
              >
                <input
                  type="text"
                  value={label}
                  onChange={(e) => handleRenameExtraKey(label, e.target.value)}
                  placeholder="Label (mis: Saku)"
                  className="sm:col-span-4 p-2 border border-gray-3 rounded bg-white text-xs sm:text-sm font-bold text-dark outline-none focus:border-blue"
                />
                <input
                  type="text"
                  value={value}
                  onChange={(e) => updateField(label, e.target.value)}
                  placeholder="Nilai spesifikasi"
                  className="sm:col-span-7 p-2 border border-gray-3 rounded bg-white text-xs sm:text-sm text-dark-4 outline-none focus:border-blue"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveExtraKey(label)}
                  className="sm:col-span-1 py-2 px-2 rounded bg-red/10 text-red text-xs font-bold hover:bg-red hover:text-white transition-all"
                  title="Hapus baris"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label baru (mis: Model Saku / Gramasi)"
            className="sm:col-span-4 p-2.5 border border-gray-3 rounded-md outline-none focus:border-blue text-xs sm:text-sm"
          />
          <input
            type="text"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Isi keterangan (mis: 2 saku samping kanan kiri)"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomRow();
              }
            }}
            className="sm:col-span-6 p-2.5 border border-gray-3 rounded-md outline-none focus:border-blue text-xs sm:text-sm"
          />
          <button
            type="button"
            onClick={handleAddCustomRow}
            className="sm:col-span-2 py-2.5 px-3 rounded-md bg-dark text-white text-xs font-bold hover:bg-blue transition-all"
          >
            + Tambah
          </button>
        </div>
      </div>

      {/* Live Preview matching Storefront Tab UI */}
      {showPreview && (
        <div className="pt-4 border-t border-gray-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-dark-4 block mb-3">
            Preview Tampilan di Tab Informasi Bahan
          </span>
          <div className="p-4 sm:p-6 bg-white rounded-xl border border-dashed border-gray-3">
            <div className="max-w-3xl divide-y divide-gray-3">
              {previewSeo.specs.map((row) => (
                <div
                  key={row.label}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-0"
                >
                  <span className="font-bold text-dark sm:w-1/3 text-xs sm:text-sm">
                    {row.label}
                  </span>
                  <span className="text-dark-4 sm:flex-1 text-xs sm:text-sm">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductSpecificationsEditor;
