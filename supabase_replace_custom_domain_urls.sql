-- Migration: Ganti domain Supabase lama ke custom domain https://sekolah.seragamgrosir.com
-- Jalankan di Supabase SQL Editor SETELAH:
-- 1. sekolah.seragamgrosir.com dilepas dari Vercel
-- 2. Custom Domain sekolah.seragamgrosir.com berstatus Verified & Active di Supabase
-- 3. URL gambar di domain baru sudah mengembalikan HTTP 200 OK

-- =============================================================================
-- 1. DRY-RUN CHECK (cek dulu tabel & kolom mana saja yang masih menyimpan URL lama)
-- =============================================================================
DO $$
DECLARE
  old_origin CONSTANT text := 'https://nrunbiazgozefdxixxib.supabase.co';
  r record;
  cnt bigint;
BEGIN
  FOR r IN
    SELECT c.table_name, c.column_name, c.data_type, c.udt_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema
     AND t.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
      AND (
        c.data_type IN ('text', 'character varying', 'json', 'jsonb')
        OR (c.data_type = 'ARRAY' AND c.udt_name IN ('_text', '_varchar'))
      )
    ORDER BY c.table_name, c.ordinal_position
  LOOP
    IF r.data_type IN ('text', 'character varying') THEN
      EXECUTE format(
        'SELECT count(*) FROM %I.%I WHERE %I LIKE $1',
        'public', r.table_name, r.column_name
      ) INTO cnt USING '%' || old_origin || '%';
    ELSIF r.data_type IN ('json', 'jsonb') THEN
      EXECUTE format(
        'SELECT count(*) FROM %I.%I WHERE %I::text LIKE $1',
        'public', r.table_name, r.column_name
      ) INTO cnt USING '%' || old_origin || '%';
    ELSE
      EXECUTE format(
        'SELECT count(*) FROM %I.%I WHERE array_to_string(%I, '','') LIKE $1',
        'public', r.table_name, r.column_name
      ) INTO cnt USING '%' || old_origin || '%';
    END IF;

    IF cnt > 0 THEN
      RAISE NOTICE 'Ditemukan % baris di public.%.% (%)', cnt, r.table_name, r.column_name, r.data_type;
    END IF;
  END LOOP;
END $$;

-- =============================================================================
-- 2. UPDATE DATA HISTORIS (termasuk products, categories, blogs, home_banners,
--    promos, orders.payment_proof, orders.tracking_proof, orders.notes,
--    orders.items, order_returns.proof_url, order_returns.return_receipt_url,
--    profiles.avatar_url, profiles.store_photo_url, cart_items, wishlist_items, dll.)
-- =============================================================================
BEGIN;

DO $$
DECLARE
  old_origin CONSTANT text := 'https://nrunbiazgozefdxixxib.supabase.co';
  new_origin CONSTANT text := 'https://sekolah.seragamgrosir.com';
  r record;
  updated_rows bigint;
BEGIN
  FOR r IN
    SELECT c.table_name, c.column_name, c.data_type, c.udt_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema
     AND t.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
      AND (
        c.data_type IN ('text', 'character varying', 'json', 'jsonb')
        OR (c.data_type = 'ARRAY' AND c.udt_name IN ('_text', '_varchar'))
      )
    ORDER BY c.table_name, c.ordinal_position
  LOOP
    IF r.data_type IN ('text', 'character varying') THEN
      EXECUTE format(
        'UPDATE %I.%I SET %I = replace(%I, $1, $2) WHERE %I LIKE $3',
        'public', r.table_name, r.column_name, r.column_name, r.column_name
      ) USING old_origin, new_origin, '%' || old_origin || '%';
    ELSIF r.data_type = 'jsonb' THEN
      EXECUTE format(
        'UPDATE %I.%I SET %I = replace(%I::text, $1, $2)::jsonb WHERE %I::text LIKE $3',
        'public', r.table_name, r.column_name, r.column_name, r.column_name
      ) USING old_origin, new_origin, '%' || old_origin || '%';
    ELSIF r.data_type = 'json' THEN
      EXECUTE format(
        'UPDATE %I.%I SET %I = replace(%I::text, $1, $2)::json WHERE %I::text LIKE $3',
        'public', r.table_name, r.column_name, r.column_name, r.column_name
      ) USING old_origin, new_origin, '%' || old_origin || '%';
    ELSE
      EXECUTE format(
        'UPDATE %I.%I SET %I = ARRAY(SELECT replace(elem, $1, $2) FROM unnest(%I) AS elem) WHERE array_to_string(%I, '','') LIKE $3',
        'public', r.table_name, r.column_name, r.column_name, r.column_name
      ) USING old_origin, new_origin, '%' || old_origin || '%';
    END IF;

    GET DIAGNOSTICS updated_rows = ROW_COUNT;
    IF updated_rows > 0 THEN
      RAISE NOTICE 'Diperbarui % baris di public.%.% (%)', updated_rows, r.table_name, r.column_name, r.data_type;
    END IF;
  END LOOP;
END $$;

COMMIT;
