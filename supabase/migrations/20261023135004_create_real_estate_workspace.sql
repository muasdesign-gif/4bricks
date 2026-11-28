/*
# Create the real estate workspace data model

1. New tables
- `profiles`: authenticated workspace members; only the owner can see the team directory.
- `leads`: customer enquiries assigned to one member.
- `properties`: company property inventory owned and moderated by the CEO.
- `activity_logs`: CEO-visible audit feed for team activity.

2. Security
- Every table has RLS enabled.
- Agents can only read/update leads assigned to them.
- Only the workspace owner can manage profiles, properties, assignments, and the full activity feed.
- Profile updates are restricted to user-editable fields.
- A private property image bucket is created with owner-only writes.

3. Important notes
- The first account registered with `ceo@skylineestates.com` receives the owner role.
- All other registered accounts receive the agent role.
- This migration does not delete existing data.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text,
  role text NOT NULL DEFAULT 'agent' CHECK (role IN ('owner', 'agent')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  email text,
  property_interest text,
  area text,
  budget text,
  source text,
  status text NOT NULL DEFAULT 'New',
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  property_type text NOT NULL,
  status text NOT NULL DEFAULT 'For Sale',
  price text,
  location text,
  bedrooms integer DEFAULT 0,
  bathrooms integer DEFAULT 0,
  area text,
  image_url text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leads_assigned_to_idx ON public.leads (assigned_to);
CREATE INDEX IF NOT EXISTS leads_created_at_idx ON public.leads (created_at DESC);
CREATE INDEX IF NOT EXISTS activity_logs_created_at_idx ON public.activity_logs (created_at DESC);

CREATE OR REPLACE FUNCTION public.is_workspace_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner');
$$;

CREATE OR REPLACE FUNCTION public.handle_new_workspace_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    CASE WHEN lower(NEW.email) = 'ceo@skylineestates.com' THEN 'owner' ELSE 'agent' END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_workspace ON auth.users;
CREATE TRIGGER on_auth_user_created_workspace
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_workspace_user();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.properties TO authenticated;
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_owner() TO authenticated;

DROP POLICY IF EXISTS profiles_select_private ON public.profiles;
CREATE POLICY profiles_select_private ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_workspace_owner());
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS leads_select_scoped ON public.leads;
CREATE POLICY leads_select_scoped ON public.leads FOR SELECT TO authenticated USING (public.is_workspace_owner() OR assigned_to = auth.uid() OR created_by = auth.uid());
DROP POLICY IF EXISTS leads_insert_authenticated ON public.leads;
CREATE POLICY leads_insert_authenticated ON public.leads FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid() AND (public.is_workspace_owner() OR assigned_to = auth.uid() OR assigned_to IS NULL));
DROP POLICY IF EXISTS leads_update_scoped ON public.leads;
CREATE POLICY leads_update_scoped ON public.leads FOR UPDATE TO authenticated USING (public.is_workspace_owner() OR assigned_to = auth.uid()) WITH CHECK (public.is_workspace_owner() OR assigned_to = auth.uid());

DROP POLICY IF EXISTS properties_select_members ON public.properties;
CREATE POLICY properties_select_members ON public.properties FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS properties_insert_owner ON public.properties;
CREATE POLICY properties_insert_owner ON public.properties FOR INSERT TO authenticated WITH CHECK (public.is_workspace_owner() AND created_by = auth.uid());
DROP POLICY IF EXISTS properties_update_owner ON public.properties;
CREATE POLICY properties_update_owner ON public.properties FOR UPDATE TO authenticated USING (public.is_workspace_owner()) WITH CHECK (public.is_workspace_owner());
DROP POLICY IF EXISTS properties_delete_owner ON public.properties;
CREATE POLICY properties_delete_owner ON public.properties FOR DELETE TO authenticated USING (public.is_workspace_owner());

DROP POLICY IF EXISTS activity_select_owner ON public.activity_logs;
CREATE POLICY activity_select_owner ON public.activity_logs FOR SELECT TO authenticated USING (public.is_workspace_owner() OR actor_id = auth.uid());
DROP POLICY IF EXISTS activity_insert_member ON public.activity_logs;
CREATE POLICY activity_insert_member ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (actor_id = auth.uid());

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, phone, avatar_url) ON public.profiles TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_workspace_user() FROM PUBLIC, anon, authenticated;

INSERT INTO storage.buckets (id, name, public)
VALUES ('property-images', 'property-images', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS property_images_read_authenticated ON storage.objects;
CREATE POLICY property_images_read_authenticated ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'property-images');
DROP POLICY IF EXISTS property_images_insert_owner ON storage.objects;
CREATE POLICY property_images_insert_owner ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'property-images' AND public.is_workspace_owner());
DROP POLICY IF EXISTS property_images_update_owner ON storage.objects;
CREATE POLICY property_images_update_owner ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'property-images' AND public.is_workspace_owner()) WITH CHECK (bucket_id = 'property-images' AND public.is_workspace_owner());
DROP POLICY IF EXISTS property_images_delete_owner ON storage.objects;
CREATE POLICY property_images_delete_owner ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'property-images' AND public.is_workspace_owner());