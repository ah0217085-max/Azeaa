/*
# Storage bucket for MODEX design media

1. Purpose
   Holds studio renders / hero renders, technical CAD flat sketches and
   admin-uploaded reference images, organized as
   `designs/<design_id>/<kind>.<ext>`.

2. New Objects
   - Storage bucket `design-media` (public read so the showroom grid can
     display renders/sketches without signed URLs).
   - `design_references` subfolder for admin-only uploaded brief images.

3. Security
   - Public read of images (GET) via a SELECT policy on storage.objects.
   - Write/delete restricted to authenticated admins via is_admin().
   - Explicit grants on storage.objects for anon/authenticated.

4. Notes
   - Bucket is created idempotently via a DO block.
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'design-media') THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('design-media', 'design-media', true);
  END IF;
END $$;

DROP POLICY IF EXISTS "design_media_public_read" ON storage.objects;
CREATE POLICY "design_media_public_read" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'design-media');

DROP POLICY IF EXISTS "design_media_admin_insert" ON storage.objects;
CREATE POLICY "design_media_admin_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'design-media' AND public.is_admin());

DROP POLICY IF EXISTS "design_media_admin_update" ON storage.objects;
CREATE POLICY "design_media_admin_update" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'design-media' AND public.is_admin())
WITH CHECK (bucket_id = 'design-media' AND public.is_admin());

DROP POLICY IF EXISTS "design_media_admin_delete" ON storage.objects;
CREATE POLICY "design_media_admin_delete" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'design-media' AND public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated;
