/*
# Core identity, leads, notifications, and settings

1. New Tables
- `staff_profiles`: links auth.users to staff identity. Columns: id (uuid, = auth.users id), email, full_name, role ('ceo'|'staff'), permissions (jsonb, granular staff permissions), is_active, phone, designation, created_at, updated_at, created_by.
- `leads`: client/lead records. id, lead_code (unique readable ID), name, phone, alt_phone, source, intent ('rent'|'purchase'|'sell'), area, property_type, budget_min, budget_max, bedrooms, notes, assignee_id (fk staff_profiles), status, next_follow_up, created_at, updated_at, created_by, deleted_at, deleted_by, delete_reason.
- `lead_events`: append-only timeline. id, lead_id, event_type ('created'|'contacted'|'follow_up'|'visit_planned'|'visit_completed'|'status_change'|'note'|'reassigned'|'closed_won'|'closed_lost'|'negotiation'), notes, actor_id, metadata jsonb, created_at.
- `notifications`: in-app notifications. id, user_id (recipient), type, title, body, lead_id, read_at, created_at.
- `settings`: key/value app config. key text pk, value jsonb, updated_at, updated_by.
- `audit_events`: critical action audit. id, actor_id, action, target_type, target_id, before jsonb, after jsonb, request_id, created_at.
2. Security
- RLS enabled on all tables.
- staff_profiles: authenticated can read; users can update own row; INSERT restricted (only ceo/created_by); service_role full.
- leads: authenticated read where ceo sees all OR staff sees assigned; insert/update/delete governed by ownership/role.
- lead_events: authenticated read where they can read the lead; insert by actor who can read lead; no update/delete (append-only via policy).
- notifications: owner-only CRUD.
- settings: authenticated read; ceo write.
- audit_events: authenticated read (ceo all, staff own actions); insert by authenticated; no update/delete.
3. Grants
- Minimal grants to authenticated + service_role as needed.
4. Notes
- Owner columns default to auth.uid() where applicable.
- Lead assignee uses staff_profiles id.
- Status/follow-up kept separate as required.
*/

-- Staff profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS staff_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('ceo','staff')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  phone text,
  designation text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

ALTER TABLE staff_profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON staff_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON staff_profiles TO service_role;

DROP POLICY IF EXISTS "staff_read_all" ON staff_profiles;
CREATE POLICY "staff_read_all"
ON staff_profiles FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "staff_update_own" ON staff_profiles;
CREATE POLICY "staff_update_own"
ON staff_profiles FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "staff_insert_ceo" ON staff_profiles;
CREATE POLICY "staff_insert_ceo"
ON staff_profiles FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role = 'ceo' AND sp.is_active = true)
);

-- Leads
CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_code text UNIQUE NOT NULL DEFAULT '',
  name text NOT NULL,
  phone text NOT NULL,
  alt_phone text,
  source text,
  intent text NOT NULL CHECK (intent IN ('rent','purchase','sell')),
  area text,
  property_type text,
  budget_min numeric(14,2),
  budget_max numeric(14,2),
  bedrooms integer,
  notes text,
  assignee_id uuid REFERENCES staff_profiles(id),
  status text NOT NULL DEFAULT 'Incoming' CHECK (status IN ('Incoming','Assigned','Contacted','Follow-up Required','Visit Planned','Visit Completed','Negotiation','Closed Won','Closed Lost')),
  next_follow_up date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES auth.users(id),
  delete_reason text
);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON leads TO service_role;

-- Helper: is current user an active ceo
-- (inline subquery used in policies)

DROP POLICY IF EXISTS "leads_select" ON leads;
CREATE POLICY "leads_select"
ON leads FOR SELECT TO authenticated
USING (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR assignee_id = auth.uid()
    OR assignee_id IS NULL
  )
);

DROP POLICY IF EXISTS "leads_insert_public" ON leads;
-- public form submissions: anon can insert (will be assigned later by ceo)
-- We allow anon insert only via the public form. Assignee null, status Incoming.
CREATE POLICY "leads_insert_public"
ON leads FOR INSERT TO anon, authenticated
WITH CHECK (assignee_id IS NULL AND status = 'Incoming' AND deleted_at IS NULL);

DROP POLICY IF EXISTS "leads_insert_assigned" ON leads;
CREATE POLICY "leads_insert_assigned"
ON leads FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR assignee_id = auth.uid()
);

DROP POLICY IF EXISTS "leads_update" ON leads;
CREATE POLICY "leads_update"
ON leads FOR UPDATE TO authenticated
USING (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR assignee_id = auth.uid()
  )
)
WITH CHECK (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR assignee_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "leads_delete" ON leads;
-- soft-delete only; actual row delete restricted to ceo (via service role / edge function)
CREATE POLICY "leads_delete"
ON leads FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Lead events (append-only)
CREATE TABLE IF NOT EXISTS lead_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  notes text,
  actor_id uuid REFERENCES auth.users(id),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE lead_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON lead_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON lead_events TO service_role;

DROP POLICY IF EXISTS "events_select" ON lead_events;
CREATE POLICY "events_select"
ON lead_events FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM leads l
    WHERE l.id = lead_events.lead_id
    AND l.deleted_at IS NULL
    AND (
      EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
      OR l.assignee_id = auth.uid()
      OR l.assignee_id IS NULL
    )
  )
);

DROP POLICY IF EXISTS "events_insert" ON lead_events;
CREATE POLICY "events_insert"
ON lead_events FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM leads l
    WHERE l.id = lead_events.lead_id
    AND l.deleted_at IS NULL
    AND (
      EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
      OR l.assignee_id = auth.uid()
    )
  )
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE, DELETE ON notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO service_role;

DROP POLICY IF EXISTS "notif_select_own" ON notifications;
CREATE POLICY "notif_select_own"
ON notifications FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notif_update_own" ON notifications;
CREATE POLICY "notif_update_own"
ON notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notif_delete_own" ON notifications;
CREATE POLICY "notif_delete_own"
ON notifications FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- Settings
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON settings TO service_role;

DROP POLICY IF EXISTS "settings_select" ON settings;
CREATE POLICY "settings_select"
ON settings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "settings_write_ceo" ON settings;
CREATE POLICY "settings_write_ceo"
ON settings FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

DROP POLICY IF EXISTS "settings_update_ceo" ON settings;
CREATE POLICY "settings_update_ceo"
ON settings FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Audit events
CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  action text NOT NULL,
  target_type text,
  target_id text,
  before jsonb,
  after jsonb,
  request_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON audit_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_events TO service_role;

DROP POLICY IF EXISTS "audit_select" ON audit_events;
CREATE POLICY "audit_select"
ON audit_events FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR actor_id = auth.uid()
);

DROP POLICY IF EXISTS "audit_insert" ON audit_events;
CREATE POLICY "audit_insert"
ON audit_events FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_leads_assignee ON leads(assignee_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lead_events_lead ON lead_events(lead_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read_at);
