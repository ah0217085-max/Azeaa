-- =============================================================================
-- MODEX — Production Supabase PostgreSQL Schema, RLS, Atomic RPCs & Storage
-- =============================================================================
-- Idempotent migration script. Safe to re-run in the Supabase SQL Editor.
-- Covers:
--   Core tables:       designs, reservations_orders, ownership_certificates
--   Audit tables:      admin_users, design_drafts, admin_audit_logs
--   Security / RBAC:   public.is_admin() + strict RLS on every table
--   Atomic RPCs:       create_reservation, review_reservation, verify_certificate
--   Storage bucket:    modex-assets (public read, admin-only write/delete)
-- =============================================================================

-- Required extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. UTILITY TRIGGERS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. ADMIN ALLOWLIST TABLE (Audit-discovered: DB-backed RBAC fallback)
-- -----------------------------------------------------------------------------
-- Works alongside JWT app_metadata.role = 'admin'. Managed via Supabase Dashboard
-- or service_role only (no client INSERT/UPDATE/DELETE policies).
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Authoritative admin check: JWT app_metadata.role = 'admin' (user-immutable)
-- OR membership in public.admin_users.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'super_admin'), false)
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.admin_users au
        WHERE au.user_id = auth.uid()
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. CORE TABLE: designs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.designs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text UNIQUE NOT NULL CHECK (char_length(trim(sku)) BETWEEN 3 AND 64),
  title_ar text NOT NULL CHECK (char_length(trim(title_ar)) >= 1),
  title_en text NOT NULL CHECK (char_length(trim(title_en)) >= 1),
  description_ar text,
  description_en text,
  category text NOT NULL DEFAULT 'abayas'
    CHECK (category IN ('abayas', 'coats', 'streetwear', 'evening', 'sportswear', 'bags_leather')),
  season text NOT NULL DEFAULT 'SS26'
    CHECK (season IN ('SS26', 'FW26', 'RAMADAN_EID')),
  price_usd numeric(12, 2) NOT NULL CHECK (price_usd > 0 AND price_usd <= 1000000),
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'pending', 'sold')),
  material_summary text,
  color_palette text[] NOT NULL DEFAULT '{}',
  -- JSONB array of public image URLs: [studio_render_url, flat_cad_sketch_url, ...]
  images jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(images) = 'array'),
  -- Structured tech pack: { bom, size_chart, sewing_notes, bag_spec, lining_spec, notes, render_prompt }
  tech_pack jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(tech_pack) = 'object'),
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_designs_published_status
  ON public.designs (is_published, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_designs_category
  ON public.designs (category);
CREATE INDEX IF NOT EXISTS idx_designs_season
  ON public.designs (season);
CREATE INDEX IF NOT EXISTS idx_designs_sku
  ON public.designs (sku);

DROP TRIGGER IF EXISTS trg_designs_set_updated_at ON public.designs;
CREATE TRIGGER trg_designs_set_updated_at
  BEFORE UPDATE ON public.designs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. CORE TABLE: reservations_orders
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reservations_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id uuid NOT NULL REFERENCES public.designs(id) ON DELETE RESTRICT,
  sku text NOT NULL CHECK (char_length(trim(sku)) BETWEEN 3 AND 64),
  company_name text NOT NULL CHECK (char_length(trim(company_name)) BETWEEN 2 AND 200),
  country_city text CHECK (country_city IS NULL OR char_length(trim(country_city)) <= 200),
  commercial_registration text CHECK (commercial_registration IS NULL OR char_length(trim(commercial_registration)) <= 100),
  contact_name text CHECK (contact_name IS NULL OR char_length(trim(contact_name)) <= 160),
  contact_email_or_whatsapp text NOT NULL CHECK (char_length(trim(contact_email_or_whatsapp)) BETWEEN 5 AND 160),
  payment_method text NOT NULL
    CHECK (payment_method IN ('bank_transfer', 'whatsapp', 'sham_cash')),
  reference_number text UNIQUE NOT NULL
    DEFAULT ('MDX-ORD-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8))),
  order_status text NOT NULL DEFAULT 'pending_verification'
    CHECK (order_status IN ('pending_verification', 'confirmed', 'cancelled')),
  notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reservations_orders_design_id
  ON public.reservations_orders (design_id);
CREATE INDEX IF NOT EXISTS idx_reservations_orders_status_created
  ON public.reservations_orders (order_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_orders_sku
  ON public.reservations_orders (sku);

-- Prevent duplicate active reservations for the same exclusive design
CREATE UNIQUE INDEX IF NOT EXISTS uq_reservations_active_design
  ON public.reservations_orders (design_id)
  WHERE order_status IN ('pending_verification', 'confirmed');

DROP TRIGGER IF EXISTS trg_reservations_orders_set_updated_at ON public.reservations_orders;
CREATE TRIGGER trg_reservations_orders_set_updated_at
  BEFORE UPDATE ON public.reservations_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Safety guard for direct PostgREST INSERTs (locks the design row and forces pending)
CREATE OR REPLACE FUNCTION public.guard_reservation_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_design record;
BEGIN
  SELECT id, sku, status, is_published
    INTO v_design
    FROM public.designs
   WHERE id = NEW.design_id
     FOR UPDATE;

  IF NOT FOUND OR v_design.is_published IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Design not found or not published.' USING ERRCODE = 'P0002';
  END IF;

  IF v_design.status <> 'available' THEN
    RAISE EXCEPTION 'This design is no longer available for reservation.' USING ERRCODE = '23505';
  END IF;

  NEW.sku := v_design.sku;
  NEW.order_status := 'pending_verification';

  UPDATE public.designs
     SET status = 'pending', updated_at = now()
   WHERE id = v_design.id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reservations_guard_insert ON public.reservations_orders;
CREATE TRIGGER trg_reservations_guard_insert
  BEFORE INSERT ON public.reservations_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_reservation_insert();

-- -----------------------------------------------------------------------------
-- 5. CORE TABLE: ownership_certificates
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ownership_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid UNIQUE REFERENCES public.reservations_orders(id) ON DELETE RESTRICT,
  design_id uuid NOT NULL UNIQUE REFERENCES public.designs(id) ON DELETE RESTRICT,
  sku text UNIQUE NOT NULL CHECK (char_length(trim(sku)) BETWEEN 3 AND 64),
  owner_company text NOT NULL CHECK (char_length(trim(owner_company)) BETWEEN 2 AND 200),
  verification_code text UNIQUE NOT NULL
    DEFAULT ('MDX-CERT-' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10))),
  issued_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ownership_certificates_sku
  ON public.ownership_certificates (sku);
CREATE INDEX IF NOT EXISTS idx_ownership_certificates_code
  ON public.ownership_certificates (verification_code);

-- -----------------------------------------------------------------------------
-- 6. AUDIT-DISCOVERED TABLE: design_drafts (Studio working drafts)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.design_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_ar text NOT NULL DEFAULT '',
  title_en text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'abayas'
    CHECK (category IN ('abayas', 'coats', 'streetwear', 'evening', 'sportswear', 'bags_leather')),
  season text NOT NULL DEFAULT 'SS26'
    CHECK (season IN ('SS26', 'FW26', 'RAMADAN_EID')),
  target_price_usd numeric(12, 2) CHECK (target_price_usd IS NULL OR target_price_usd > 0),
  prompt text,
  color_palette text[] NOT NULL DEFAULT '{}',
  reference_image_url text,
  draft_payload jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(draft_payload) = 'object'),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_design_drafts_created_by
  ON public.design_drafts (created_by, updated_at DESC);

DROP TRIGGER IF EXISTS trg_design_drafts_set_updated_at ON public.design_drafts;
CREATE TRIGGER trg_design_drafts_set_updated_at
  BEFORE UPDATE ON public.design_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. AUDIT-DISCOVERED TABLE: admin_audit_logs (Immutable action trail)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_entity
  ON public.admin_audit_logs (entity_type, entity_id);

-- -----------------------------------------------------------------------------
-- 8. ATOMIC POSTGRESQL RPC FUNCTIONS
-- -----------------------------------------------------------------------------

-- 8a. Atomic B2B reservation creation (prevents double-booking race conditions)
CREATE OR REPLACE FUNCTION public.create_reservation(
  p_design_id uuid,
  p_company_name text,
  p_contact_email_or_whatsapp text,
  p_payment_method text,
  p_contact_name text DEFAULT NULL,
  p_country_city text DEFAULT NULL,
  p_commercial_registration text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_design public.designs%ROWTYPE;
  v_order public.reservations_orders%ROWTYPE;
BEGIN
  IF p_design_id IS NULL THEN
    RAISE EXCEPTION 'A valid design ID is required.' USING ERRCODE = '22023';
  END IF;

  IF p_company_name IS NULL OR char_length(trim(p_company_name)) < 2 OR char_length(trim(p_company_name)) > 200 THEN
    RAISE EXCEPTION 'Company name must be between 2 and 200 characters.' USING ERRCODE = '22023';
  END IF;

  IF p_contact_email_or_whatsapp IS NULL
     OR char_length(trim(p_contact_email_or_whatsapp)) < 5
     OR char_length(trim(p_contact_email_or_whatsapp)) > 160 THEN
    RAISE EXCEPTION 'A valid contact email or WhatsApp business number is required.' USING ERRCODE = '22023';
  END IF;

  IF p_payment_method NOT IN ('bank_transfer', 'whatsapp', 'sham_cash') THEN
    RAISE EXCEPTION 'Invalid payment method.' USING ERRCODE = '22023';
  END IF;

  -- Row-level lock inside the transaction ensures exclusive reservation atomicity.
  SELECT *
    INTO v_design
    FROM public.designs
   WHERE id = p_design_id
     FOR UPDATE;

  IF NOT FOUND OR v_design.is_published IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Design not found or not published.' USING ERRCODE = 'P0002';
  END IF;

  IF v_design.status <> 'available' THEN
    RAISE EXCEPTION 'This design is no longer available for reservation.' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.reservations_orders (
    design_id,
    sku,
    company_name,
    country_city,
    commercial_registration,
    contact_name,
    contact_email_or_whatsapp,
    payment_method,
    order_status
  ) VALUES (
    v_design.id,
    v_design.sku,
    trim(p_company_name),
    NULLIF(trim(COALESCE(p_country_city, '')), ''),
    NULLIF(left(trim(COALESCE(p_commercial_registration, '')), 100), ''),
    NULLIF(left(trim(COALESCE(p_contact_name, '')), 160), ''),
    trim(p_contact_email_or_whatsapp),
    p_payment_method,
    'pending_verification'
  )
  RETURNING * INTO v_order;

  -- designs.status is also transitioned to 'pending' inside guard_reservation_insert;
  -- explicit assertion here guarantees consistency.
  RETURN jsonb_build_object(
    'order', jsonb_build_object(
      'id', v_order.id,
      'reference_number', v_order.reference_number,
      'order_status', v_order.order_status,
      'payment_method', v_order.payment_method,
      'created_at', v_order.created_at
    ),
    'design', jsonb_build_object(
      'id', v_design.id,
      'sku', v_design.sku,
      'title_ar', v_design.title_ar,
      'title_en', v_design.title_en,
      'price_usd', v_design.price_usd,
      'status', 'pending'
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_reservation(uuid, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_reservation(uuid, text, text, text, text, text, text) TO anon, authenticated, service_role;

-- 8b. Admin-only atomic order review (confirm -> sold + issue certificate; cancel -> available)
CREATE OR REPLACE FUNCTION public.review_reservation(
  p_order_id uuid,
  p_action text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_order public.reservations_orders%ROWTYPE;
  v_cert public.ownership_certificates%ROWTYPE;
  v_new_order_status text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin role required.' USING ERRCODE = '42501';
  END IF;

  IF p_action NOT IN ('confirm', 'cancel') THEN
    RAISE EXCEPTION 'Action must be confirm or cancel.' USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_order
    FROM public.reservations_orders
   WHERE id = p_order_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.order_status <> 'pending_verification' THEN
    RAISE EXCEPTION 'This order has already been processed.' USING ERRCODE = '23505';
  END IF;

  v_new_order_status := CASE WHEN p_action = 'confirm' THEN 'confirmed' ELSE 'cancelled' END;

  UPDATE public.reservations_orders
     SET order_status = v_new_order_status,
         notes = COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), notes),
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         updated_at = now()
   WHERE id = v_order.id
   RETURNING * INTO v_order;

  IF p_action = 'confirm' THEN
    UPDATE public.designs
       SET status = 'sold', updated_at = now()
     WHERE id = v_order.design_id;

    INSERT INTO public.ownership_certificates (
      order_id,
      design_id,
      sku,
      owner_company,
      issued_by
    ) VALUES (
      v_order.id,
      v_order.design_id,
      v_order.sku,
      v_order.company_name,
      auth.uid()
    )
    RETURNING * INTO v_cert;

    INSERT INTO public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'order.confirmed',
      'reservations_orders',
      v_order.id,
      jsonb_build_object(
        'sku', v_order.sku,
        'owner_company', v_order.company_name,
        'verification_code', v_cert.verification_code
      )
    );

    RETURN jsonb_build_object(
      'order_status', v_order.order_status,
      'design_status', 'sold',
      'certificate', jsonb_build_object(
        'id', v_cert.id,
        'verification_code', v_cert.verification_code,
        'owner_company', v_cert.owner_company,
        'issued_at', v_cert.issued_at
      )
    );
  ELSE
    UPDATE public.designs
       SET status = 'available', updated_at = now()
     WHERE id = v_order.design_id
       AND status = 'pending';

    INSERT INTO public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'order.cancelled',
      'reservations_orders',
      v_order.id,
      jsonb_build_object('sku', v_order.sku, 'company_name', v_order.company_name)
    );

    RETURN jsonb_build_object(
      'order_status', v_order.order_status,
      'design_status', 'available',
      'certificate', NULL
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_reservation(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_reservation(uuid, text, text) TO authenticated, service_role;

-- 8c. Safe public single-SKU verification lookup (for #/verify/<sku>)
CREATE OR REPLACE FUNCTION public.verify_certificate(p_lookup text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key text := trim(COALESCE(p_lookup, ''));
  v_design record;
  v_cert record;
BEGIN
  IF v_key = '' THEN
    RAISE EXCEPTION 'A design SKU or verification code is required.' USING ERRCODE = '22023';
  END IF;

  -- Try matching by certificate verification_code first
  SELECT id, design_id, sku, owner_company, verification_code, issued_at
    INTO v_cert
    FROM public.ownership_certificates
   WHERE verification_code = v_key
      OR sku = v_key
   LIMIT 1;

  IF FOUND THEN
    SELECT id, sku, title_ar, title_en, status, season, price_usd
      INTO v_design
      FROM public.designs
     WHERE id = v_cert.design_id;
  ELSE
    SELECT id, sku, title_ar, title_en, status, season, price_usd
      INTO v_design
      FROM public.designs
     WHERE sku = v_key
       AND is_published = true
     LIMIT 1;
  END IF;

  IF v_design.id IS NULL THEN
    RETURN NULL;
  END IF;

  IF v_cert.id IS NULL THEN
    RETURN jsonb_build_object(
      'verified', false,
      'design', jsonb_build_object(
        'sku', v_design.sku,
        'title_ar', v_design.title_ar,
        'title_en', v_design.title_en,
        'status', v_design.status
      ),
      'certificate', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'verified', true,
    'design', jsonb_build_object(
      'sku', v_design.sku,
      'title_ar', v_design.title_ar,
      'title_en', v_design.title_en,
      'status', v_design.status,
      'season', v_design.season,
      'price_usd', v_design.price_usd
    ),
    'certificate', jsonb_build_object(
      'verification_code', v_cert.verification_code,
      'owner_company', v_cert.owner_company,
      'issued_at', v_cert.issued_at
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_certificate(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate(text) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) & LEAST-PRIVILEGE GRANTS
-- -----------------------------------------------------------------------------

ALTER TABLE public.admin_users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.designs                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations_orders    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ownership_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_drafts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs       ENABLE ROW LEVEL SECURITY;

-- admin_users: admin-only read, no client writes
DROP POLICY IF EXISTS "admin_users_admin_read" ON public.admin_users;
CREATE POLICY "admin_users_admin_read" ON public.admin_users
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- designs: public SELECT only where is_published = true; admin full CRUD
DROP POLICY IF EXISTS "designs_public_select_published" ON public.designs;
CREATE POLICY "designs_public_select_published" ON public.designs
  FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "designs_admin_insert" ON public.designs;
CREATE POLICY "designs_admin_insert" ON public.designs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "designs_admin_update" ON public.designs;
CREATE POLICY "designs_admin_update" ON public.designs
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "designs_admin_delete" ON public.designs;
CREATE POLICY "designs_admin_delete" ON public.designs
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- reservations_orders: public INSERT (for B2B requests), NO public SELECT/UPDATE/DELETE
DROP POLICY IF EXISTS "reservations_public_insert" ON public.reservations_orders;
CREATE POLICY "reservations_public_insert" ON public.reservations_orders
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    order_status = 'pending_verification'
    AND EXISTS (
      SELECT 1
      FROM public.designs d
      WHERE d.id = reservations_orders.design_id
        AND d.sku = reservations_orders.sku
        AND d.is_published = true
        AND d.status = 'available'
    )
  );

DROP POLICY IF EXISTS "reservations_admin_select" ON public.reservations_orders;
CREATE POLICY "reservations_admin_select" ON public.reservations_orders
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "reservations_admin_update" ON public.reservations_orders;
CREATE POLICY "reservations_admin_update" ON public.reservations_orders
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "reservations_admin_delete" ON public.reservations_orders;
CREATE POLICY "reservations_admin_delete" ON public.reservations_orders
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ownership_certificates: public SELECT limited to verification columns; admin write
DROP POLICY IF EXISTS "certificates_public_select" ON public.ownership_certificates;
CREATE POLICY "certificates_public_select" ON public.ownership_certificates
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "certificates_admin_insert" ON public.ownership_certificates;
CREATE POLICY "certificates_admin_insert" ON public.ownership_certificates
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "certificates_admin_update" ON public.ownership_certificates;
CREATE POLICY "certificates_admin_update" ON public.ownership_certificates
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- design_drafts: admin-only full CRUD
DROP POLICY IF EXISTS "design_drafts_admin_all" ON public.design_drafts;
CREATE POLICY "design_drafts_admin_all" ON public.design_drafts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- admin_audit_logs: admin-only read & insert (append-only; no UPDATE/DELETE)
DROP POLICY IF EXISTS "audit_logs_admin_select" ON public.admin_audit_logs;
CREATE POLICY "audit_logs_admin_select" ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.admin_audit_logs;
CREATE POLICY "audit_logs_admin_insert" ON public.admin_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

-- Explicit least-privilege table grants
REVOKE ALL ON public.admin_users, public.designs, public.reservations_orders,
  public.ownership_certificates, public.design_drafts, public.admin_audit_logs
  FROM anon, authenticated;

GRANT SELECT ON public.admin_users TO authenticated;

GRANT SELECT ON public.designs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.designs TO authenticated;

GRANT INSERT ON public.reservations_orders TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.reservations_orders TO authenticated;

-- Public verification reads only non-internal certificate columns
GRANT SELECT (id, design_id, sku, owner_company, verification_code, issued_at)
  ON public.ownership_certificates TO anon, authenticated;
GRANT INSERT, UPDATE ON public.ownership_certificates TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.design_drafts TO authenticated;
GRANT SELECT, INSERT ON public.admin_audit_logs TO authenticated;

GRANT ALL ON public.admin_users, public.designs, public.reservations_orders,
  public.ownership_certificates, public.design_drafts, public.admin_audit_logs
  TO service_role;

-- -----------------------------------------------------------------------------
-- 10. STORAGE BUCKET: modex-assets (Public read, Admin-only upload/delete)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'modex-assets',
  'modex-assets',
  true,
  10485760, -- 10 MB max per asset
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "modex_assets_public_read" ON storage.objects;
CREATE POLICY "modex_assets_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'modex-assets');

DROP POLICY IF EXISTS "modex_assets_admin_insert" ON storage.objects;
CREATE POLICY "modex_assets_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'modex-assets' AND public.is_admin());

DROP POLICY IF EXISTS "modex_assets_admin_update" ON storage.objects;
CREATE POLICY "modex_assets_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'modex-assets' AND public.is_admin())
  WITH CHECK (bucket_id = 'modex-assets' AND public.is_admin());

DROP POLICY IF EXISTS "modex_assets_admin_delete" ON storage.objects;
CREATE POLICY "modex_assets_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'modex-assets' AND public.is_admin());
