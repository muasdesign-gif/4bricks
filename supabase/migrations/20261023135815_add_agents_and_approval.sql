/*
# Add agents directory and property approval workflow

1. New Tables
- `agents`: CEO-managed directory of all real estate agents
  - id (uuid, pk), name, email, phone, role, status, avatar_url, join_date, created_by, created_at
  - Unique index on lower(email) for auth-user matching

2. Modified Tables
- `leads`: Added `assigned_agent_id` (uuid -> agents, nullable)
- `properties`: Added `approved` (boolean, default false)

3. New Functions
- `current_agent_id()`: SECURITY DEFINER — maps auth user to agent record by JWT email

4. Security
- `agents`: RLS enabled. CEO can INSERT/UPDATE/DELETE; users can SELECT only their own record (by email).
- `leads`: SELECT/INSERT/UPDATE policies updated to check `assigned_agent_id` via `current_agent_id()`.
- `properties`: Agents can now INSERT (approved=false only); CEO controls approval via WITH CHECK.
- `property-images` storage bucket made public; all authenticated can upload, only CEO can delete.
*/

CREATE TABLE IF NOT EXISTS public.agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text,
  phone text,
  role text NOT NULL DEFAULT 'Agent',
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  avatar_url text,
  join_date date,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS agents_email_lower_key ON public.agents (lower(COALESCE(email, '')));

ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS assigned_agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS approved boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS leads_assigned_agent_idx ON public.leads (assigned_agent_id);

CREATE OR REPLACE FUNCTION public.current_agent_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id FROM public.agents a WHERE a.email = auth.jwt() ->> 'email';
$$;

ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.agents TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_agent_id() TO authenticated;

DROP POLICY IF EXISTS agents_select_limited ON public.agents;
CREATE POLICY agents_select_limited ON public.agents FOR SELECT TO authenticated
  USING (public.is_workspace_owner() OR email = auth.jwt() ->> 'email');

DROP POLICY IF EXISTS agents_insert_owner ON public.agents;
CREATE POLICY agents_insert_owner ON public.agents FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_owner() AND created_by = auth.uid());

DROP POLICY IF EXISTS agents_update_owner ON public.agents;
CREATE POLICY agents_update_owner ON public.agents FOR UPDATE TO authenticated
  USING (public.is_workspace_owner()) WITH CHECK (public.is_workspace_owner());

DROP POLICY IF EXISTS agents_delete_owner ON public.agents;
CREATE POLICY agents_delete_owner ON public.agents FOR DELETE TO authenticated
  USING (public.is_workspace_owner());

DROP POLICY IF EXISTS leads_select_scoped ON public.leads;
CREATE POLICY leads_select_scoped ON public.leads FOR SELECT TO authenticated
  USING (public.is_workspace_owner() OR assigned_to = auth.uid() OR assigned_agent_id = public.current_agent_id() OR created_by = auth.uid());

DROP POLICY IF EXISTS leads_insert_authenticated ON public.leads;
CREATE POLICY leads_insert_authenticated ON public.leads FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND (public.is_workspace_owner() OR assigned_agent_id IS NULL OR assigned_agent_id = public.current_agent_id()));

DROP POLICY IF EXISTS leads_update_scoped ON public.leads;
CREATE POLICY leads_update_scoped ON public.leads FOR UPDATE TO authenticated
  USING (public.is_workspace_owner() OR assigned_to = auth.uid() OR assigned_agent_id = public.current_agent_id() OR created_by = auth.uid())
  WITH CHECK (public.is_workspace_owner() OR assigned_agent_id = public.current_agent_id() OR assigned_agent_id IS NULL);

DROP POLICY IF EXISTS properties_insert_owner ON public.properties;
CREATE POLICY properties_insert_members ON public.properties FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND (public.is_workspace_owner() OR approved = false));

DROP POLICY IF EXISTS properties_update_owner ON public.properties;
CREATE POLICY properties_update_members ON public.properties FOR UPDATE TO authenticated
  USING (public.is_workspace_owner() OR created_by = auth.uid())
  WITH CHECK (public.is_workspace_owner() OR (created_by = auth.uid() AND approved = false));

UPDATE storage.buckets SET public = true WHERE id = 'property-images';

DROP POLICY IF EXISTS property_images_read_authenticated ON storage.objects;
CREATE POLICY property_images_read_all ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'property-images');

DROP POLICY IF EXISTS property_images_insert_owner ON storage.objects;
CREATE POLICY property_images_insert_members ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'property-images');

DROP POLICY IF EXISTS property_images_update_owner ON storage.objects;
CREATE POLICY property_images_update_owner ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'property-images' AND public.is_workspace_owner())
  WITH CHECK (bucket_id = 'property-images' AND public.is_workspace_owner());

DROP POLICY IF EXISTS property_images_delete_owner ON storage.objects;
CREATE POLICY property_images_delete_owner ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'property-images' AND public.is_workspace_owner());