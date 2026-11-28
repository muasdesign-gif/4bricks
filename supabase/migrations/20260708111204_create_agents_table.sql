/*
# Create agents table and storage bucket

1. New Tables
  - `agents`
    - `id` (uuid, primary key)
    - `name` (text, not null) - agent's full name
    - `role` (text, not null) - job title / role
    - `phone` (text) - contact phone number
    - `email` (text) - contact email
    - `deals` (text) - number of deals e.g. "150+"
    - `rating` (text) - agent rating e.g. "4.8"
    - `image_url` (text) - URL to agent photo stored in Supabase Storage
    - `sort_order` (int, default 0) - display order
    - `created_at` (timestamptz)

2. Security
  - Enable RLS on `agents`.
  - Anon + authenticated can SELECT (public agents page).
  - Only authenticated (admin) can INSERT, UPDATE, DELETE.

3. Storage
  - Create `agent-images` bucket (public).
  - Allow authenticated users to upload.
  - Allow anon to read (public photos).
*/

CREATE TABLE IF NOT EXISTS agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  deals text NOT NULL DEFAULT '',
  rating text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE agents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_agents" ON agents;
CREATE POLICY "anon_select_agents" ON agents FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "auth_insert_agents" ON agents;
CREATE POLICY "auth_insert_agents" ON agents FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_agents" ON agents;
CREATE POLICY "auth_update_agents" ON agents FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_agents" ON agents;
CREATE POLICY "auth_delete_agents" ON agents FOR DELETE
  TO authenticated USING (true);

-- Storage bucket for agent images
INSERT INTO storage.buckets (id, name, public)
VALUES ('agent-images', 'agent-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "agent_images_select" ON storage.objects;
CREATE POLICY "agent_images_select" ON storage.objects FOR SELECT
  TO anon, authenticated USING (bucket_id = 'agent-images');

DROP POLICY IF EXISTS "agent_images_insert" ON storage.objects;
CREATE POLICY "agent_images_insert" ON storage.objects FOR INSERT
  TO authenticated WITH CHECK (bucket_id = 'agent-images');

DROP POLICY IF EXISTS "agent_images_update" ON storage.objects;
CREATE POLICY "agent_images_update" ON storage.objects FOR UPDATE
  TO authenticated USING (bucket_id = 'agent-images');

DROP POLICY IF EXISTS "agent_images_delete" ON storage.objects;
CREATE POLICY "agent_images_delete" ON storage.objects FOR DELETE
  TO authenticated USING (bucket_id = 'agent-images');
