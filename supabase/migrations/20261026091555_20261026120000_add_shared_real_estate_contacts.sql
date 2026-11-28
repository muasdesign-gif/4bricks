/*
# Add shared Karachi real-estate contacts directory

## 1. New Tables
- `shared_contacts`
- `id`: unique contact identifier.
- `name`: contact or business name.
- `phone`: phone number used by staff for calling.
- `area`: Karachi area or locality.
- `block`: block, phase, sector, or street identifier.
- `company`: agency, builder, or business name.
- `notes`: optional CEO-provided context.
- `created_by`: the CEO who imported the contact.
- `created_at`: import timestamp.

## 2. Security
- RLS is enabled on `shared_contacts`.
- All signed-in workspace members can read the shared directory.
- Only the workspace owner can insert, update, or delete contacts.
- Table access is granted only to authenticated users; service role access is retained for backend administration.

## 3. Indexes
- Adds searchable indexes for area, block, and phone/name lookup support.

## 4. Important Notes
1. This directory is intentionally shared among signed-in staff because it is a company-wide contact book.
2. CEO bulk upload is performed through the existing authenticated browser session; the database policy remains the final authorization boundary.
*/

CREATE TABLE IF NOT EXISTS public.shared_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  area text,
  block text,
  company text,
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shared_contacts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.shared_contacts TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shared_contacts TO authenticated;
GRANT ALL ON public.shared_contacts TO service_role;

CREATE INDEX IF NOT EXISTS shared_contacts_area_idx ON public.shared_contacts (lower(area));
CREATE INDEX IF NOT EXISTS shared_contacts_block_idx ON public.shared_contacts (lower(block));
CREATE INDEX IF NOT EXISTS shared_contacts_phone_idx ON public.shared_contacts (phone);
CREATE INDEX IF NOT EXISTS shared_contacts_name_idx ON public.shared_contacts (lower(name));

DROP POLICY IF EXISTS "shared_contacts_select_team" ON public.shared_contacts;
CREATE POLICY "shared_contacts_select_team" ON public.shared_contacts FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "shared_contacts_insert_owner" ON public.shared_contacts;
CREATE POLICY "shared_contacts_insert_owner" ON public.shared_contacts FOR INSERT
  TO authenticated WITH CHECK (public.is_workspace_owner() AND created_by = auth.uid());

DROP POLICY IF EXISTS "shared_contacts_update_owner" ON public.shared_contacts;
CREATE POLICY "shared_contacts_update_owner" ON public.shared_contacts FOR UPDATE
  TO authenticated USING (public.is_workspace_owner()) WITH CHECK (public.is_workspace_owner());

DROP POLICY IF EXISTS "shared_contacts_delete_owner" ON public.shared_contacts;
CREATE POLICY "shared_contacts_delete_owner" ON public.shared_contacts FOR DELETE
  TO authenticated USING (public.is_workspace_owner());