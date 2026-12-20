-- ============================================================
-- Fitur Pengembalian Barang & Komplain Pelanggan
-- Jalankan di Supabase SQL Editor (opsional: sistem juga punya
-- fallback otomatis jika tabel ini belum dibuat)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.order_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NULL,
  customer_name TEXT,
  customer_phone TEXT,
  reason TEXT NOT NULL,
  detail TEXT,
  proof_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  return_courier TEXT,
  return_tracking_number TEXT,
  return_receipt_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.order_returns
  ADD COLUMN IF NOT EXISTS return_courier TEXT,
  ADD COLUMN IF NOT EXISTS return_tracking_number TEXT,
  ADD COLUMN IF NOT EXISTS return_receipt_url TEXT;

CREATE INDEX IF NOT EXISTS idx_order_returns_order_id ON public.order_returns(order_id);
CREATE INDEX IF NOT EXISTS idx_order_returns_created_at ON public.order_returns(created_at DESC);

ALTER TABLE public.order_returns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access order_returns" ON public.order_returns;
CREATE POLICY "Service role full access order_returns"
ON public.order_returns
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can view own order_returns" ON public.order_returns;
CREATE POLICY "Users can view own order_returns"
ON public.order_returns
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
