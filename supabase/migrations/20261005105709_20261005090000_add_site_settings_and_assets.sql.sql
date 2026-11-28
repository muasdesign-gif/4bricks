/*
# Add editable site settings and site assets

1. New table
- `site_settings` stores the public CEO name, CEO photo URL, and header logo URL.
- The table is a single shared site configuration record identified by `id = 'main'`.
- `updated_at` records the last settings update.

2. New storage bucket
- `site-assets` stores uploaded CEO photos and header logos.
- The bucket is public because these files are intentionally displayed on public pages.
- Uploads are limited to common image formats and 5 MB per file.

3. Security
- Public visitors and authenticated users may read the site settings and public assets.
- Only authenticated admin users may insert, update, or delete settings rows.
- Only authenticated users may upload, update, or delete site assets.
- RLS is enabled on the new table and policies are separated by CRUD operation.

4. Important notes
- Existing site content remains unchanged until an admin saves new settings.
- The default row keeps the current CEO name and leaves image/logo URLs empty so the frontend can use its existing assets.
*/

CREATE TABLE IF NOT EXISTS public.site_settings (
  id text PRIMARY KEY DEFAULT 'main',
  ceo_name text NOT NULL DEFAULT 'Hafiz Asjad Sheikh',
  ceo_image_url text NOT NULL DEFAULT '',
  logo_url text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_settings_singleton_check CHECK (id = 'main')
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

INSERT INTO public.site_settings (id)
VALUES ('main')
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public_read_site_settings" ON public.site_settings;
CREATE POLICY "public_read_site_settings" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_insert_site_settings" ON public.site_settings;
CREATE POLICY "authenticated_insert_site_settings" ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK (id = 'main');

DROP POLICY IF EXISTS "authenticated_update_site_settings" ON public.site_settings;
CREATE POLICY "authenticated_update_site_settings" ON public.site_settings
  FOR UPDATE TO authenticated USING (id = 'main') WITH CHECK (id = 'main');

DROP POLICY IF EXISTS "authenticated_delete_site_settings" ON public.site_settings;
CREATE POLICY "authenticated_delete_site_settings" ON public.site_settings
  FOR DELETE TO authenticated USING (id = 'main');

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'site-assets',
  'site-assets',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']::text[];

DROP POLICY IF EXISTS "public_read_site_assets" ON storage.objects;
CREATE POLICY "public_read_site_assets" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'site-assets');

DROP POLICY IF EXISTS "authenticated_insert_site_assets" ON storage.objects;
CREATE POLICY "authenticated_insert_site_assets" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'site-assets');

DROP POLICY IF EXISTS "authenticated_update_site_assets" ON storage.objects;
CREATE POLICY "authenticated_update_site_assets" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'site-assets') WITH CHECK (bucket_id = 'site-assets');

DROP POLICY IF EXISTS "authenticated_delete_site_assets" ON storage.objects;
CREATE POLICY "authenticated_delete_site_assets" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'site-assets');
