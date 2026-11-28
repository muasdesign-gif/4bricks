/*
# Add video support to properties

1. Modified Tables
- `properties`
  - Adds `video_url` column (text, nullable) to store an uploaded property video URL.

2. Storage
  - Creates `property-videos` bucket (public) for uploading property tour videos.
  - Allows authenticated users to upload/update/delete videos.
  - Public read via bucket public URL (no SELECT policy needed, matching the images bucket pattern).

3. Data Safety
- No existing data is modified or deleted.
- The new column is nullable so existing rows remain valid.

4. Security
- RLS policies on `properties` table are unchanged.
- Storage policies follow the same pattern as `property-images`.
*/

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS video_url text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('property-videos', 'property-videos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "property_videos_insert" ON storage.objects;
CREATE POLICY "property_videos_insert" ON storage.objects FOR INSERT
  TO authenticated WITH CHECK (bucket_id = 'property-videos');

DROP POLICY IF EXISTS "property_videos_update" ON storage.objects;
CREATE POLICY "property_videos_update" ON storage.objects FOR UPDATE
  TO authenticated USING (bucket_id = 'property-videos');

DROP POLICY IF EXISTS "property_videos_delete" ON storage.objects;
CREATE POLICY "property_videos_delete" ON storage.objects FOR DELETE
  TO authenticated USING (bucket_id = 'property-videos');
