"use client";
import React, { useState, useEffect } from "react";
import { adminDb } from "@/lib/admin-db";
import toast from "react-hot-toast";
import { translateError } from "@/lib/error-translator";

const AdminTestimonials = () => {
  const [testimonials, setTestimonials] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [showUnreviewedProducts, setShowUnreviewedProducts] = useState(false);

  const reviewedProductIds = new Set(
    testimonials
      .filter((t) => t.product_id)
      .map((t) => Number(t.product_id))
  );
  const unreviewedProducts = products.filter(
    (p) => !reviewedProductIds.has(Number(p.id))
  );

  const startNewReviewForProduct = (productId: number) => {
    setEditingItem(null);
    setFormData({
      name: "",
      role: "Pembeli Terverifikasi",
      comment: "",
      rating: "5",
      image_url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100",
      product_id: String(productId),
    });
    setShowForm(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const [formData, setFormData] = useState({
    name: "",
    role: "",
    comment: "",
    rating: "5",
    image_url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100",
    product_id: ""
  });

  const syncProductReviewSummary = async (productId?: number | null) => {
    if (!productId) return;

    const { data: ratingsData } = await adminDb({
      table: "testimonials",
      action: "select",
      columns: "rating",
      match: { column: "product_id", value: productId }
    });
    const totalReviews = ratingsData?.length || 0;
    const avgRating =
      totalReviews > 0
        ? Number(
            (
              ratingsData.reduce((sum: number, row: any) => sum + Number(row.rating || 0), 0) /
              totalReviews
            ).toFixed(1)
          )
        : 0;

    await fetch("/api/update-product-rating", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        reviews: totalReviews,
        rating: avgRating
      })
    });
  };

  const fetchTestimonials = async () => {
    setLoading(true);
    const { data } = await adminDb({
      table: 'testimonials',
      action: 'select',
      orderBy: { column: 'created_at', ascending: false }
    });
    if (data) setTestimonials(data);
    setLoading(false);
  };

  useEffect(() => {
    let isMounted = true;
    const fetchInitialData = async () => {
      setLoading(true);
      const [{ data: testimonialsData }, { data: productsData }] = await Promise.all([
        adminDb({
          table: 'testimonials',
          action: 'select',
          orderBy: { column: 'created_at', ascending: false }
        }),
        adminDb({
          table: 'products',
          action: 'select',
          columns: 'id,title',
          orderBy: { column: 'title', ascending: true }
        })
      ]);
      if (isMounted) {
        if (testimonialsData) setTestimonials(testimonialsData);
        if (productsData) setProducts(productsData);
        setLoading(false);
      }
    };
    fetchInitialData();
    return () => { isMounted = false; };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const parsedProductId = formData.product_id ? parseInt(formData.product_id) : null;
    const submitData = {
      name: formData.name,
      role: formData.role,
      comment: formData.comment,
      rating: parseInt(formData.rating),
      image_url: formData.image_url,
      product_id: parsedProductId
    };

    let error;
    if (editingItem) {
      const { error: err } = await adminDb({
        table: 'testimonials',
        action: 'update',
        data: submitData,
        match: { column: 'id', value: editingItem.id }
      });
      error = err;
    } else {
      const { error: err } = await adminDb({
        table: 'testimonials',
        action: 'insert',
        data: submitData
      });
      error = err;
    }

    if (error) {
      toast.error(translateError(error.message));
    } else {
      if (editingItem?.product_id && editingItem.product_id !== parsedProductId) {
        await syncProductReviewSummary(editingItem.product_id);
      }
      if (parsedProductId) {
        await syncProductReviewSummary(parsedProductId);
      }
      toast.success(editingItem ? "Testimoni diperbarui!" : "Testimoni ditambahkan!");
      setShowForm(false);
      setEditingItem(null);
      setFormData({
        name: "",
        role: "",
        comment: "",
        rating: "5",
        image_url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100",
        product_id: ""
      });
      fetchTestimonials();
    }
    setLoading(false);
  };

  const handleDelete = async (item: any) => {
    if (!confirm("Apakah Anda yakin ingin menghapus testimoni ini?")) return;
    
    try {
      const { error } = await adminDb({
        table: 'testimonials',
        action: 'delete',
        match: { column: 'id', value: item.id }
      });

      if (error) throw error;
      
      if (item.product_id) {
        await syncProductReviewSummary(item.product_id);
      }
      toast.success("Testimoni berhasil dihapus");
      fetchTestimonials();
    } catch (err: any) {
      toast.error(translateError(err.message));
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-10">
        <h2 className="text-2xl font-bold text-dark">Kelola Testimoni</h2>
        <button
          onClick={() => {
            setShowForm(!showForm);
            setEditingItem(null);
          }}
          className="w-full sm:w-auto bg-blue text-white py-3 px-8 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-blue-dark transition-all shadow-md"
        >
          {showForm ? "Batal" : "+ Tambah Testimoni"}
        </button>
      </div>

      {!loading && products.length > 0 && (
        <div className="mb-8 p-5 bg-blue/5 border border-blue/20 rounded-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-dark">
                Cakupan Ulasan Produk (Rich Results / Search Console):{" "}
                <span className="text-blue">
                  {products.length - unreviewedProducts.length} / {products.length} produk
                </span>{" "}
                sudah memiliki ulasan
              </p>
              <p className="text-xs text-dark-4 mt-1">
                {unreviewedProducts.length > 0
                  ? `${unreviewedProducts.length} produk belum memiliki ulasan pembeli sehingga kolom review & aggregateRating di Search Console masih kosong (peringatan non-kritis). Tambahkan hanya ulasan nyata dari pembeli.`
                  : "Semua produk sudah memiliki minimal 1 ulasan pembeli."}
              </p>
            </div>
            {unreviewedProducts.length > 0 && (
              <button
                type="button"
                onClick={() => setShowUnreviewedProducts((prev) => !prev)}
                className="text-xs font-bold text-blue hover:underline whitespace-nowrap text-left sm:text-right"
              >
                {showUnreviewedProducts
                  ? "Sembunyikan Daftar"
                  : `Lihat ${unreviewedProducts.length} Produk Belum Diulas`}
              </button>
            )}
          </div>

          {showUnreviewedProducts && unreviewedProducts.length > 0 && (
            <div className="mt-4 pt-4 border-t border-blue/15 flex flex-wrap gap-2">
              {unreviewedProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => startNewReviewForProduct(p.id)}
                  className="text-xs bg-white border border-gray-3 hover:border-blue hover:text-blue px-3 py-1.5 rounded-lg font-medium transition-colors"
                >
                  + {p.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-12 p-8 bg-gray-1 rounded-xl border border-gray-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Nama Pelanggan</label>
              <input
                required
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue"
                placeholder="mis: Ibu Siti"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Peran / Jabatan</label>
              <input
                type="text"
                value={formData.role}
                onChange={(e) => setFormData({...formData, role: e.target.value})}
                className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue"
                placeholder="mis: Orang Tua Murid SD"
              />
            </div>
            <div className="flex flex-col gap-2 md:col-span-2">
              <label className="text-sm font-medium">Isi Testimoni</label>
              <textarea
                required
                rows={3}
                value={formData.comment}
                onChange={(e) => setFormData({...formData, comment: e.target.value})}
                className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue"
                placeholder="Tulis ulasan pelanggan di sini..."
              ></textarea>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Rating (1-5)</label>
              <input
                type="number"
                min="1"
                max="5"
                value={formData.rating}
                onChange={(e) => setFormData({...formData, rating: e.target.value})}
                className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">URL Foto</label>
              <input
                type="text"
                value={formData.image_url}
                onChange={(e) => setFormData({...formData, image_url: e.target.value})}
                className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue"
              />
            </div>
            <div className="flex flex-col gap-2 md:col-span-2">
              <label className="text-sm font-medium">Produk Terkait (Opsional)</label>
              <select
                value={formData.product_id}
                onChange={(e) => setFormData({...formData, product_id: e.target.value})}
                className="p-3 border border-gray-3 rounded-md outline-none focus:border-blue bg-white"
              >
                <option value="">-- Testimoni Umum (Semua Produk) --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="mt-8 bg-blue text-white py-3 px-10 rounded-md font-bold hover:bg-blue-dark transition-all"
          >
            {loading ? "Menyimpan..." : "Simpan Testimoni"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {testimonials.map((t) => (
          <div key={t.id} className="p-6 bg-white rounded-xl border border-gray-3 shadow-sm relative group">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-blue/5 flex items-center justify-center text-blue font-black text-sm border border-blue/10 shadow-sm flex-shrink-0">
                {t.name ? t.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
              </div>
              <div>
                <h4 className="font-bold text-dark">{t.name}</h4>
                <p className="text-xs text-dark-4">{t.role}</p>
              </div>
            </div>
            <div className="flex text-orange mb-3">
              {Array.from({ length: t.rating }).map((_, i) => (
                <span key={i}>★</span>
              ))}
            </div>
            {t.product_id && (
              <span className="inline-block mb-2 px-2.5 py-0.5 rounded-full bg-blue/10 text-blue text-[11px] font-bold">
                {products.find((p) => p.id === t.product_id)?.title || `Produk #${t.product_id}`}
              </span>
            )}
            <p className="text-sm text-dark-4 italic">"{t.comment}"</p>
            
            <div className="absolute top-4 right-4 flex gap-2 z-20">
              <button onClick={() => {
                setEditingItem(t);
                setFormData({
                  name: t.name,
                  role: t.role || "",
                  comment: t.comment,
                  rating: t.rating.toString(),
                  image_url: t.image_url || "",
                  product_id: t.product_id ? String(t.product_id) : ""
                });
                setShowForm(true);
              }} className="bg-blue/10 text-blue py-1 px-3 rounded text-xs font-bold hover:bg-blue hover:text-white transition-all">Edit</button>
              <button onClick={() => handleDelete(t)} className="bg-red/10 text-red py-1 px-3 rounded text-xs font-bold hover:bg-red hover:text-white transition-all">Hapus</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminTestimonials;
