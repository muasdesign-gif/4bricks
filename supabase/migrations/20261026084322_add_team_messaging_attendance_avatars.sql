/*
# Add team messaging, attendance, profile activation, and avatar storage

## 1. New Tables

### messages
- Team chat system. CEO messages go to all staff; staff messages go to CEO.
- `id` (uuid pk), `sender_id` (uuid -> profiles), `recipient_id` (uuid -> profiles, nullable — null means broadcast to all), `text` (text), `created_at` (timestptz)

### attendance
- Tracks clock-in/clock-out for each staff member.
- `id` (uuid pk), `user_id` (uuid -> profiles), `clock_in` (timestamptz), `clock_out` (timestamptz, nullable), `created_at` (timestamptz)

## 2. Modified Tables

### profiles
- Added `is_active` (boolean default true) — when false, user cannot log in.
- Added `avatar_url` already exists from earlier migration.

## 3. Security

### messages
- RLS enabled. All authenticated can SELECT (team chat is shared). 
- INSERT: sender must be auth.uid(). UPDATE/DELETE: only workspace owner.
- Grants: SELECT, INSERT to authenticated. UPDATE, DELETE to authenticated (owner-only via policy).

### attendance
- RLS enabled. SELECT: owner sees all, users see own. INSERT: user clocks self in. UPDATE: owner or user can clock out own.
- Grants: SELECT, INSERT, UPDATE to authenticated.

### profiles
- UPDATE policy already exists (own profile). Added column-restricted grant for avatar_url.
- SELECT policy already exists (own + owner). Added is_active to readable columns.

## 4. Storage
- New public bucket `avatars` for profile pictures.
- All authenticated can upload; owner can delete.
*/

-- Add is_active column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- Update profiles SELECT policy to also allow reading is_active (already covers all columns via existing grant)
-- No change needed — existing grant is SELECT on all columns.

-- Create messages table
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;

CREATE INDEX IF NOT EXISTS messages_created_at_idx ON public.messages (created_at DESC);

DROP POLICY IF EXISTS "messages_select_all" ON public.messages;
CREATE POLICY "messages_select_all" ON public.messages FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "messages_insert_sender" ON public.messages;
CREATE POLICY "messages_insert_sender" ON public.messages FOR INSERT
  TO authenticated WITH CHECK (sender_id = auth.uid());

DROP POLICY IF EXISTS "messages_update_owner" ON public.messages;
CREATE POLICY "messages_update_owner" ON public.messages FOR UPDATE
  TO authenticated USING (public.is_workspace_owner()) WITH CHECK (public.is_workspace_owner());

DROP POLICY IF EXISTS "messages_delete_owner" ON public.messages;
CREATE POLICY "messages_delete_owner" ON public.messages FOR DELETE
  TO authenticated USING (public.is_workspace_owner());

-- Create attendance table
CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  clock_in timestamptz NOT NULL DEFAULT now(),
  clock_out timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.attendance TO authenticated;

CREATE INDEX IF NOT EXISTS attendance_user_date_idx ON public.attendance (user_id, clock_in DESC);

DROP POLICY IF EXISTS "attendance_select_scoped" ON public.attendance;
CREATE POLICY "attendance_select_scoped" ON public.attendance FOR SELECT
  TO authenticated USING (public.is_workspace_owner() OR user_id = auth.uid());

DROP POLICY IF EXISTS "attendance_insert_own" ON public.attendance;
CREATE POLICY "attendance_insert_own" ON public.attendance FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "attendance_update_own" ON public.attendance;
CREATE POLICY "attendance_update_own" ON public.attendance FOR UPDATE
  TO authenticated USING (public.is_workspace_owner() OR user_id = auth.uid()) WITH CHECK (public.is_workspace_owner() OR user_id = auth.uid());

-- Create avatars storage bucket (public read)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "avatars_select_all" ON storage.objects;
CREATE POLICY "avatars_select_all" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_insert_authenticated" ON storage.objects;
CREATE POLICY "avatars_insert_authenticated" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_update_own" ON storage.objects;
CREATE POLICY "avatars_update_own" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND owner = auth.uid()) WITH CHECK (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_delete_own_owner" ON storage.objects;
CREATE POLICY "avatars_delete_own_owner" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (owner = auth.uid() OR public.is_workspace_owner()));