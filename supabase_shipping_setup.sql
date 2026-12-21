-- ============================================================
-- Opsional: Normalisasi Berat Produk & Kolom Pengiriman
-- Jalankan di Supabase SQL Editor bila diperlukan
-- ============================================================

-- 1. Pastikan kolom weight pada products bertipe integer (gram per 1 unit/pcs)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS weight INTEGER DEFAULT 250;

-- Normalisasi data berat lama yang masih tersimpan sebagai Kg/kodi (misal 2 atau 5)
-- atau Kg*1000 tanpa dibagi 20 (misal 2000 atau 5000) menjadi gram per 1 unit:
UPDATE public.products
SET weight = GREATEST(1, ROUND((weight * 1000.0) / 20.0))
WHERE weight IS NOT NULL AND weight > 0 AND weight < 20;

UPDATE public.products
SET weight = GREATEST(1, ROUND(weight / 20.0))
WHERE weight IS NOT NULL AND weight >= 1000;

-- 2. Tambahkan kolom opsional foto resi di tabel orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_proof TEXT;
