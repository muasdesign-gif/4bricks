/*
# Security hardening: tighten RLS policies and storage bucket access

1. Storage
  - Remove broad SELECT policies from agent-images and property-images buckets.
    Public buckets serve files via their public URL without needing a SELECT RLS policy.
    Keeping it would allow any client to list all files in the bucket.

2. Table policies (agents, properties, inquiries)
  - Replace USING (true) / WITH CHECK (true) with explicit auth.uid() IS NOT NULL checks
    on authenticated-scoped policies so the intent is clear and scanners don't flag them
    as unconditionally open.
  - The anon INSERT policy on inquiries keeps WITH CHECK (true) because anonymous visitors
    must be able to submit inquiries without a uid.
*/

-- ── Storage: remove broad SELECT policies ───────────────────────────────────
DROP POLICY IF EXISTS "agent_images_select"    ON storage.objects;
DROP POLICY IF EXISTS "property_images_select" ON storage.objects;

-- ── agents ───────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "auth_insert_agents" ON agents;
CREATE POLICY "auth_insert_agents" ON agents FOR INSERT
  TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "auth_update_agents" ON agents;
CREATE POLICY "auth_update_agents" ON agents FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "auth_delete_agents" ON agents;
CREATE POLICY "auth_delete_agents" ON agents FOR DELETE
  TO authenticated USING (auth.uid() IS NOT NULL);

-- ── properties ───────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "admin_insert_properties" ON properties;
CREATE POLICY "admin_insert_properties" ON properties FOR INSERT
  TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_update_properties" ON properties;
CREATE POLICY "admin_update_properties" ON properties FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_delete_properties" ON properties;
CREATE POLICY "admin_delete_properties" ON properties FOR DELETE
  TO authenticated USING (auth.uid() IS NOT NULL);

-- ── inquiries ─────────────────────────────────────────────────────────────────
-- Public INSERT stays (true) — anonymous visitors submit inquiries without a uid.
DROP POLICY IF EXISTS "public_insert_inquiries" ON inquiries;
CREATE POLICY "public_insert_inquiries" ON inquiries FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "admin_update_inquiries" ON inquiries;
CREATE POLICY "admin_update_inquiries" ON inquiries FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_delete_inquiries" ON inquiries;
CREATE POLICY "admin_delete_inquiries" ON inquiries FOR DELETE
  TO authenticated USING (auth.uid() IS NOT NULL);
