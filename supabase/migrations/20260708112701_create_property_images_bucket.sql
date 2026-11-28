/*
# Create property-images storage bucket

1. Storage
  - Create `property-images` bucket (public).
  - Allow authenticated users to upload, update, delete.
  - Allow anon to read (public property photos).
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('property-images', 'property-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "property_images_select" ON storage.objects;
CREATE POLICY "property_images_select" ON storage.objects FOR SELECT
  TO anon, authenticated USING (bucket_id = 'property-images');

DROP POLICY IF EXISTS "property_images_insert" ON storage.objects;
CREATE POLICY "property_images_insert" ON storage.objects FOR INSERT
  TO authenticated WITH CHECK (bucket_id = 'property-images');

DROP POLICY IF EXISTS "property_images_update" ON storage.objects;
CREATE POLICY "property_images_update" ON storage.objects FOR UPDATE
  TO authenticated USING (bucket_id = 'property-images');

DROP POLICY IF EXISTS "property_images_delete" ON storage.objects;
CREATE POLICY "property_images_delete" ON storage.objects FOR DELETE
  TO authenticated USING (bucket_id = 'property-images');
