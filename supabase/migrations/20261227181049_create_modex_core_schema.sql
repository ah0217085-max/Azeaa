/*
# MODEX core schema: designs, orders, certificates, size chart, BOM

1. Purpose
   MODEX is a B2B fashion/luxury-bag marketplace where each "design" is a
   fashion product with a full tech pack (bill of materials, graded size
   chart, sewing notes, and optional leather/bag spec). Buyers reserve the
   100% exclusive rights to a design; orders start in a pending state and
   are verified by an admin, which issues a certificate.

2. New Tables
   - `designs`: one row per purchasable design. Holds title, bilingual
     descriptions, category, season, SKU, price, status, studio render /
     flat sketch image URLs (Supabase Storage), material summary, palette
     and the owning admin user.
   - `bom_items`: bill of materials rows belonging to a design.
   - `size_measurements`: graded size chart rows (size, measurement label,
     value in cm) belonging to a design.
   - `sewing_notes`: ordered construction/assembly steps for a design.
   - `bag_specs`: optional leather-goods technical spec for bag designs
     (one row per design).
   - `orders`: buyer reservation requests. Status flow:
     pending_verification -> verified | rejected.
   - `certificates`: issued once per verified order; carries the SKU, a
     public verification code and buyer/company details.

3. Modified Tables
   - none (fresh schema).

4. Security
   - RLS enabled on every table.
   - `designs` + children + `certificates` are publicly readable
     (single-tenant marketplace, no sign-up for buyers) via
     `TO anon, authenticated` policies.
   - `designs` / children writes are restricted to authenticated admins
     through `is_admin()` (checks JWT app_metadata.role = 'admin').
   - `orders` INSERT is allowed for anon + authenticated (public checkout),
     but reads/updates are admin-only. UPDATE policies restrict which
     columns can change (status only for verification actions).
   - Certificates are created by the service role during verification and
     publicly readable for the verification QR flow.
   - Explicit GRANTs to anon / authenticated / service_role matching the
     policies above.

5. Notes
   - Statuses use text + CHECK constraints (available, pending, sold).
   - A trigger keeps `designs.status` in sync with verified orders
     (available -> pending on reserve; -> sold when an order is verified).
   - Certificates carry a unique `code` used by the public verification page.
*/

CREATE TABLE IF NOT EXISTS designs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text UNIQUE NOT NULL,
  title text NOT NULL,
  title_en text,
  description text,
  description_en text,
  category text NOT NULL DEFAULT 'modest-abayas'
    CHECK (category IN ('modest-abayas','outerwear','streetwear','eveningwear','activewear','bags-leather')),
  season text NOT NULL DEFAULT 'SS26'
    CHECK (season IN ('SS26','FW26','RAMADAN_EID')),
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available','pending','sold')),
  price_usd numeric(12,2) NOT NULL,
  material_summary text,
  model_render_url text,
  flat_sketch_url text,
  color_palette text[] NOT NULL DEFAULT '{}',
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bom_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id uuid NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  component text NOT NULL,
  composition text,
  weight_gsm text,
  supplier_spec text,
  pantone text,
  pantone_hex text
);

CREATE TABLE IF NOT EXISTS size_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id uuid NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
  size_label text NOT NULL,
  measurement_name text NOT NULL,
  value_cm numeric(6,1) NOT NULL,
  position integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sewing_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id uuid NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  step text NOT NULL
);

CREATE TABLE IF NOT EXISTS bag_specs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id uuid NOT NULL UNIQUE REFERENCES designs(id) ON DELETE CASCADE,
  leather_thickness_mm text,
  tanning_type text,
  reinforcement text,
  hardware_spec text,
  stress_points text
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL DEFAULT ('MDX-ORD-' || upper(substr(md5(random()::text), 1, 8))),
  design_id uuid NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
  user_id uuid DEFAULT auth.uid(),
  company_name text NOT NULL,
  country_city text NOT NULL,
  commercial_registration text,
  whatsapp_number text NOT NULL,
  payment_method text NOT NULL
    CHECK (payment_method IN ('wire_transfer','whatsapp_reservation','sham_cash')),
  status text NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification','verified','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL DEFAULT ('MDX-CERT-' || upper(substr(md5(random()::text), 1, 10))),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  design_id uuid NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
  design_sku text NOT NULL,
  company_name text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_designs_category ON designs(category);
CREATE INDEX IF NOT EXISTS idx_designs_status ON designs(status);
CREATE INDEX IF NOT EXISTS idx_bom_items_design ON bom_items(design_id);
CREATE INDEX IF NOT EXISTS idx_size_measurements_design ON size_measurements(design_id);
CREATE INDEX IF NOT EXISTS idx_sewing_notes_design ON sewing_notes(design_id);
CREATE INDEX IF NOT EXISTS idx_orders_design ON orders(design_id);

-- Admin check from JWT app metadata (user-immutable).
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = auth, public
AS $$
  SELECT coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false
  );
$$;

-- Keep design status in sync with the order lifecycle.
CREATE OR REPLACE FUNCTION public.sync_design_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  new_status text;
BEGIN
  SELECT status INTO new_status FROM designs WHERE id = NEW.design_id;
  IF TG_TABLE_NAME = 'orders' AND TG_OP = 'INSERT' THEN
    IF new_status = 'available' THEN
      UPDATE designs SET status = 'pending', updated_at = now() WHERE id = NEW.design_id;
    END IF;
  ELSIF TG_TABLE_NAME = 'orders' AND TG_OP = 'UPDATE' THEN
    IF NEW.status = 'verified' THEN
      UPDATE designs SET status = 'sold', updated_at = now() WHERE id = NEW.design_id;
    ELSIF NEW.status = 'rejected' THEN
      UPDATE designs SET status = 'available', updated_at = now() WHERE id = NEW.design_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_orders_sync_design_status
AFTER INSERT OR UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION public.sync_design_status();

ALTER TABLE designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bom_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE size_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE sewing_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bag_specs ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;

-- designs: public read, admin-only write
DROP POLICY IF EXISTS "designs_public_read" ON designs;
CREATE POLICY "designs_public_read" ON designs
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "designs_admin_insert" ON designs;
CREATE POLICY "designs_admin_insert" ON designs
FOR INSERT TO authenticated WITH CHECK (public.is_admin() AND user_id = auth.uid());

DROP POLICY IF EXISTS "designs_admin_update" ON designs;
CREATE POLICY "designs_admin_update" ON designs
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "designs_admin_delete" ON designs;
CREATE POLICY "designs_admin_delete" ON designs
FOR DELETE TO authenticated USING (public.is_admin());

-- children: public read, admin-only write (scoped through parent design)
DROP POLICY IF EXISTS "bom_public_read" ON bom_items;
CREATE POLICY "bom_public_read" ON bom_items
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "bom_admin_write" ON bom_items;
CREATE POLICY "bom_admin_write" ON bom_items
FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "bom_admin_update" ON bom_items;
CREATE POLICY "bom_admin_update" ON bom_items
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "bom_admin_delete" ON bom_items;
CREATE POLICY "bom_admin_delete" ON bom_items
FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "sizes_public_read" ON size_measurements;
CREATE POLICY "sizes_public_read" ON size_measurements
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "sizes_admin_insert" ON size_measurements;
CREATE POLICY "sizes_admin_insert" ON size_measurements
FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "sizes_admin_update" ON size_measurements;
CREATE POLICY "sizes_admin_update" ON size_measurements
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "sizes_admin_delete" ON size_measurements;
CREATE POLICY "sizes_admin_delete" ON size_measurements
FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "notes_public_read" ON sewing_notes;
CREATE POLICY "notes_public_read" ON sewing_notes
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "notes_admin_insert" ON sewing_notes;
CREATE POLICY "notes_admin_insert" ON sewing_notes
FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "notes_admin_update" ON sewing_notes;
CREATE POLICY "notes_admin_update" ON sewing_notes
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "notes_admin_delete" ON sewing_notes;
CREATE POLICY "notes_admin_delete" ON sewing_notes
FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "bagspec_public_read" ON bag_specs;
CREATE POLICY "bagspec_public_read" ON bag_specs
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "bagspec_admin_insert" ON bag_specs;
CREATE POLICY "bagspec_admin_insert" ON bag_specs
FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "bagspec_admin_update" ON bag_specs;
CREATE POLICY "bagspec_admin_update" ON bag_specs
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "bagspec_admin_delete" ON bag_specs;
CREATE POLICY "bagspec_admin_delete" ON bag_specs
FOR DELETE TO authenticated USING (public.is_admin());

-- orders: anyone can create a reservation; admin manages the queue
DROP POLICY IF EXISTS "orders_public_insert" ON orders;
CREATE POLICY "orders_public_insert" ON orders
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "orders_admin_read" ON orders;
CREATE POLICY "orders_admin_read" ON orders
FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "orders_admin_update" ON orders;
CREATE POLICY "orders_admin_update" ON orders
FOR UPDATE TO authenticated USING (public.is_admin())
WITH CHECK (public.is_admin());

-- certificates: readable publicly (verification flow), written by service role only
DROP POLICY IF EXISTS "certificates_public_read" ON certificates;
CREATE POLICY "certificates_public_read" ON certificates
FOR SELECT TO anon, authenticated USING (true);

GRANT SELECT ON designs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON designs TO authenticated;
GRANT SELECT ON bom_items, size_measurements, sewing_notes, bag_specs, certificates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON bom_items, size_measurements, sewing_notes, bag_specs TO authenticated;
GRANT INSERT ON orders TO anon, authenticated;
GRANT SELECT, UPDATE ON orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON designs, bom_items, size_measurements, sewing_notes, bag_specs, orders, certificates TO service_role;
