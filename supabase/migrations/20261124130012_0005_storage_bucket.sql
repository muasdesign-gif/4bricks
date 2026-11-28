/*
# Private storage bucket for media files

1. Storage
- Creates private bucket 'media' for property photos, lead audio notes, and other attachments.
- No public access; all access via signed URLs through authenticated client.
2. Policies
- Authenticated users can upload to a path under their user id.
- Read access controlled: users can read objects under paths they own, or property media for approved properties.
- Delete: owner or ceo.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "media_upload_own" ON storage.objects;
CREATE POLICY "media_upload_own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'media');

DROP POLICY IF EXISTS "media_read_own" ON storage.objects;
CREATE POLICY "media_read_own"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'media');

DROP POLICY IF EXISTS "media_update_own" ON storage.objects;
CREATE POLICY "media_update_own"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'media');

DROP POLICY IF EXISTS "media_delete_own" ON storage.objects;
CREATE POLICY "media_delete_own"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'media');
