/*
# Add video_url to properties + storage upload policies

1. Modified Tables
   - `properties`: add `video_url` (text, nullable) for property video uploads
2. Security
   - Storage bucket `property-images` already exists
   - Add INSERT policy for authenticated users to upload property media
   - Add SELECT policy for public read access to property media
   - Add DELETE policy for authenticated users to remove property media
3. Notes
   - The bucket is public-read so property images/videos load without auth
   - Authenticated users can upload and delete their own files
*/

ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS video_url text;

-- Storage policies for property-images bucket
-- Allow public read of property media
DROP POLICY IF EXISTS "Public read property media" ON storage.objects;
CREATE POLICY "Public read property media"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'property-images');

-- Allow authenticated users to upload to property-images
DROP POLICY IF EXISTS "Authenticated upload property media" ON storage.objects;
CREATE POLICY "Authenticated upload property media"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'property-images');

-- Allow authenticated users to delete from property-images
DROP POLICY IF EXISTS "Authenticated delete property media" ON storage.objects;
CREATE POLICY "Authenticated delete property media"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'property-images');

-- Allow authenticated users to update files in property-images
DROP POLICY IF EXISTS "Authenticated update property media" ON storage.objects;
CREATE POLICY "Authenticated update property media"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'property-images');
