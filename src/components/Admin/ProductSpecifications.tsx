"use client";
import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { adminDb, revalidateProductCaches } from "@/lib/admin-db";
import { normalizeProduct } from "@/lib/product-format";
import {
  buildProductSeoDetails,
  buildSpecificationsPayload,
  parseProductSpecifications,
  ProductSpecifications,
} from "@/lib/product-seo";
import { getProductPath } from "@/lib/product-url";
import { translateError } from "@/lib/error-translator";
import ProductSpecificationsEditor, {
  ExtendedDescriptionField,
} from "./ProductSpecificationsEditor";

const AdminProductSpecifications = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [specsDraft, setSpecsDraft] = useState<ProductSpecifications>({});
  const [extDescDraft, setExtDescDraft] = useState("");

  const initDraftFromProduct = (product: any) => {
    const normalized = normalizeProduct(product);
    const { specsMap, extendedDescription } = parseProductSpecifications(
      product?.specifications
    );
    const defaultExt = buildProductSeoDetails({
      ...normalized,
      specifications: {},
    }).paragraphs.join("\n\n");

    setSpecsDraft(specsMap);
    setExtDescDraft(extendedDescription || defaultExt);
  };

  const fetchProducts = async () => {
    setLoading(true);
    const { data, error } = await adminDb({
      table: "products",
      action: "select",
      orderBy: { column: "id", ascending: true },
    });

    if (error) {
      toast.error(translateError(error.message));
    } else if (Array.isArray(data)) {
      setProducts(data);
      if (data.length > 0 && selectedId === null) {
        const first = data[0];
        setSelectedId(first.id);
        initDraftFromProduct(first);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        String(p.title || "").toLowerCase().includes(q) ||
        String(p.category || "").toLowerCase().includes(q)
    );
  }, [products, search]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) || null,
    [products, selectedId]
  );

  const normalizedSelectedProduct = useMemo(
    () => (selectedProduct ? normalizeProduct(selectedProduct) : null),
    [selectedProduct]
  );

  const handleSelectProduct = (product: any) => {
    setSelectedId(product.id);
    initDraftFromProduct(product);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !normalizedSelectedProduct) return;

    setSaving(true);
    const toastId = toast.loading("Menyimpan informasi bahan ke database...");

    try {
      const defaultExt = buildProductSeoDetails({
        ...normalizedSelectedProduct,
        specifications: {},
      }).paragraphs.join("\n\n");

      const payloadValue = buildSpecificationsPayload(
        specsDraft,
        extDescDraft,
        defaultExt
      );

      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedProduct.id,
          specifications: payloadValue,
        }),
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Gagal menyimpan spesifikasi produk");
      }

      const updatedProduct = { ...selectedProduct, specifications: payloadValue };
      setProducts((prev) =>
        prev.map((item) =>
          item.id === selectedProduct.id ? updatedProduct : item
        )
      );
      initDraftFromProduct(updatedProduct);

      await revalidateProductCaches();
      toast.success("Informasi bahan & spesifikasi tersimpan ke database!", {
        id: toastId,
      });
    } catch (err: any) {
      toast.error(translateError(err.message || "Gagal menyimpan data"), {
        id: toastId,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-2 sm:p-0 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-dark">
            Edit Informasi Bahan &amp; Spesifikasi
          </h2>
          <p className="text-xs sm:text-sm text-dark-4 mt-1">
            Pilih produk untuk mengubah Bahan Utama, Perawatan, Jahitan, dan baris spesifikasi lainnya yang tampil di tab Informasi Bahan.
          </p>
        </div>
        {selectedProduct && (
          <a
            href={getProductPath(selectedProduct.id, selectedProduct.title)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-1 border border-gray-3 text-xs font-bold text-dark hover:border-blue hover:text-blue transition-all w-fit"
          >
            Lihat Halaman Produk ↗
          </a>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-dark-4">Memuat daftar produk...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Product Selector List */}
          <div className="lg:col-span-4 bg-gray-1/60 rounded-xl border border-gray-3 p-4 space-y-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk atau kategori..."
              className="w-full p-2.5 rounded-lg border border-gray-3 bg-white text-sm outline-none focus:border-blue"
            />

            <div className="max-h-[540px] overflow-y-auto space-y-2 pr-1">
              {filteredProducts.map((p) => {
                const isSelected = p.id === selectedId;
                const { specsMap, extendedDescription } = parseProductSpecifications(
                  p.specifications
                );
                const hasCustom =
                  Object.keys(specsMap).length > 0 || Boolean(extendedDescription);
                const previewSeo = buildProductSeoDetails(normalizeProduct(p));
                const bahanPreview =
                  previewSeo.materialRows[0]?.value || "-";

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProduct(p)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                      isSelected
                        ? "bg-white border-blue shadow-sm ring-2 ring-blue/10"
                        : "bg-white border-gray-2 hover:border-gray-4"
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg bg-gray-1 border border-gray-2 overflow-hidden shrink-0">
                      <img
                        src={p.image_url || "/images/products/terbaru-seragam-sd.png"}
                        alt={p.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-dark line-clamp-1">
                        {p.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[10px] font-bold text-blue uppercase">
                          {p.category || "Produk"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            hasCustom
                              ? "bg-green/10 text-green"
                              : "bg-gray-2 text-dark-4"
                          }`}
                        >
                          {hasCustom ? "Custom DB" : "Default"}
                        </span>
                      </div>
                      <p className="text-[11px] text-dark-4 line-clamp-1 mt-1">
                        {bahanPreview}
                      </p>
                    </div>
                  </button>
                );
              })}

              {filteredProducts.length === 0 && (
                <p className="text-center text-xs text-dark-4 py-6">
                  Produk tidak ditemukan.
                </p>
              )}
            </div>
          </div>

          {/* Right: Specifications Editor */}
          <form onSubmit={handleSave} className="lg:col-span-8 space-y-5">
            {normalizedSelectedProduct ? (
              <>
                <div className="bg-gray-1 rounded-xl border border-gray-3 p-4 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-dark-4">
                      Produk Terpilih (ID #{normalizedSelectedProduct.id})
                    </span>
                    <h3 className="text-lg font-bold text-dark">
                      {normalizedSelectedProduct.title}
                    </h3>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-blue text-white py-2.5 px-6 rounded-lg font-bold text-sm hover:bg-blue-dark transition-all disabled:opacity-50 shrink-0"
                  >
                    {saving ? "Menyimpan..." : "Simpan ke Database"}
                  </button>
                </div>

                <div className="p-5 sm:p-6 bg-white rounded-xl border border-gray-3">
                  <ExtendedDescriptionField
                    value={extDescDraft}
                    productContext={normalizedSelectedProduct}
                    onChange={setExtDescDraft}
                  />
                </div>

                <ProductSpecificationsEditor
                  specifications={specsDraft}
                  productContext={normalizedSelectedProduct}
                  onChange={setSpecsDraft}
                  showPreview={true}
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-blue text-white py-3 px-8 rounded-lg font-bold text-sm hover:bg-blue-dark transition-all disabled:opacity-50"
                  >
                    {saving ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </>
            ) : (
              <div className="p-10 text-center rounded-xl border border-dashed border-gray-3 text-dark-4">
                Pilih salah satu produk di sebelah kiri untuk mengedit informasi bahan.
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminProductSpecifications;
