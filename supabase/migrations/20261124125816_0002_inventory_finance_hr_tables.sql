/*
# Properties, agents, media, attendance, leave, work, finance tables

1. New Tables (all with RLS enabled, policies added in next migration)
- properties, property_revisions, property_approvals, media_files, agents, import_batches
- attendance_sessions, attendance_corrections, leave_requests, daily_work_logs, deals
- finance_entries, payments, payroll_runs, payroll_items, salary_slips
- commission_rules, commissions, reminder_jobs, trash_items
2. Security
- RLS enabled on all; no policies yet (locked down) — added in 0003.
3. Grants
- Minimal grants to authenticated + service_role per table.
*/

-- Properties
CREATE TABLE IF NOT EXISTS properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL,
  title text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('Rent','Sale')),
  property_type text NOT NULL,
  city text,
  area text,
  block_sector text,
  address_landmark text,
  size_value numeric(12,2),
  size_unit text CHECK (size_unit IN ('sq ft','sq yd')),
  floor text,
  beds integer,
  baths integer,
  demand numeric(14,2) NOT NULL,
  lease_transfer text,
  bank_loan boolean DEFAULT false,
  utilities text,
  amenities text,
  description text,
  owner_contact text,
  source text,
  uploader_id uuid REFERENCES staff_profiles(id),
  approval_status text NOT NULL DEFAULT 'Pending Review' CHECK (approval_status IN ('Draft','Pending Review','Approved','Rejected','Changes Requested')),
  availability_status text NOT NULL DEFAULT 'Available' CHECK (availability_status IN ('Available','On Hold','Sold','Rented','Archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES auth.users(id),
  delete_reason text
);
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON properties TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON properties TO service_role;

-- Property revisions
CREATE TABLE IF NOT EXISTS property_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  revision_data jsonb NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  submitted_by uuid REFERENCES auth.users(id),
  reviewed_by uuid REFERENCES auth.users(id),
  review_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
ALTER TABLE property_revisions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON property_revisions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON property_revisions TO service_role;

-- Property approvals
CREATE TABLE IF NOT EXISTS property_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('approved','rejected','changes_requested')),
  reason text,
  actor_id uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE property_approvals ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON property_approvals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON property_approvals TO service_role;

-- Media files
CREATE TABLE IF NOT EXISTS media_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_type text NOT NULL CHECK (parent_type IN ('lead','property')),
  parent_id uuid NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text,
  size_bytes bigint,
  duration_sec integer,
  media_kind text NOT NULL CHECK (media_kind IN ('image','video','audio','document')),
  uploaded_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE media_files ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON media_files TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON media_files TO service_role;

-- Agents
CREATE TABLE IF NOT EXISTS agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_code text UNIQUE NOT NULL,
  name text NOT NULL,
  agency text,
  area text,
  phone text NOT NULL,
  alt_phone text,
  notes text,
  source text,
  import_batch text,
  archived boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES auth.users(id),
  delete_reason text
);
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON agents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON agents TO service_role;

-- Import batches
CREATE TABLE IF NOT EXISTS import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_type text NOT NULL,
  file_name text,
  total_rows integer DEFAULT 0,
  committed_rows integer DEFAULT 0,
  skipped_rows integer DEFAULT 0,
  invalid_rows integer DEFAULT 0,
  status text NOT NULL DEFAULT 'preview',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE import_batches ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON import_batches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON import_batches TO service_role;

-- Attendance sessions
CREATE TABLE IF NOT EXISTS attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  check_in timestamptz NOT NULL DEFAULT now(),
  check_out timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON attendance_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON attendance_sessions TO service_role;

-- Attendance corrections
CREATE TABLE IF NOT EXISTS attendance_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  requested_by uuid REFERENCES auth.users(id),
  reason text,
  before_data jsonb,
  after_data jsonb,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  reviewed_by uuid REFERENCES auth.users(id),
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
ALTER TABLE attendance_corrections ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON attendance_corrections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON attendance_corrections TO service_role;

-- Leave requests
CREATE TABLE IF NOT EXISTS leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leave_type text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text,
  file_path text,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected','Cancelled')),
  review_comment text,
  reviewed_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON leave_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON leave_requests TO service_role;

-- Daily work logs
CREATE TABLE IF NOT EXISTS daily_work_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  completed_tasks text,
  linked_lead_ids uuid[] DEFAULT '{}',
  pending_actions text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE daily_work_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON daily_work_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON daily_work_logs TO service_role;

-- Deals
CREATE TABLE IF NOT EXISTS deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES leads(id) ON DELETE SET NULL,
  deal_code text UNIQUE NOT NULL,
  title text NOT NULL,
  deal_amount numeric(14,2) NOT NULL,
  closed_date date NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON deals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON deals TO service_role;

-- Finance entries
CREATE TABLE IF NOT EXISTS finance_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  txn_code text UNIQUE NOT NULL,
  txn_date date NOT NULL,
  type text NOT NULL CHECK (type IN ('Income','Expense')),
  category text,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  description text,
  reference text,
  payer_payee text,
  related_deal uuid REFERENCES deals(id) ON DELETE SET NULL,
  related_staff uuid REFERENCES staff_profiles(id) ON DELETE SET NULL,
  receipt_path text,
  status text NOT NULL DEFAULT 'Posted' CHECK (status IN ('Posted','Reversed')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  reversal_of uuid REFERENCES finance_entries(id) ON DELETE SET NULL
);
ALTER TABLE finance_entries ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON finance_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON finance_entries TO service_role;

-- Payments
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_code text UNIQUE NOT NULL,
  direction text NOT NULL CHECK (direction IN ('Received','Paid')),
  payment_date date NOT NULL,
  party text,
  method text,
  reference text,
  related_txn uuid REFERENCES finance_entries(id) ON DELETE SET NULL,
  related_deal uuid REFERENCES deals(id) ON DELETE SET NULL,
  related_payroll uuid REFERENCES staff_profiles(id) ON DELETE SET NULL,
  related_commission uuid,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed','Partial','Pending')),
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON payments TO service_role;

-- Payroll runs
CREATE TABLE IF NOT EXISTS payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_month date NOT NULL,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Approved')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON payroll_runs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON payroll_runs TO service_role;

-- Payroll items
CREATE TABLE IF NOT EXISTS payroll_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  basic_salary numeric(14,2) NOT NULL DEFAULT 0,
  allowances numeric(14,2) NOT NULL DEFAULT 0,
  deductions numeric(14,2) NOT NULL DEFAULT 0,
  advances numeric(14,2) NOT NULL DEFAULT 0,
  net_payable numeric(14,2) NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'Unpaid' CHECK (payment_status IN ('Unpaid','Partially Paid','Paid')),
  paid_amount numeric(14,2) NOT NULL DEFAULT 0,
  payment_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, user_id)
);
ALTER TABLE payroll_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON payroll_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON payroll_items TO service_role;

-- Salary slips
CREATE TABLE IF NOT EXISTS salary_slips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES payroll_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slip_code text UNIQUE NOT NULL,
  pay_month date NOT NULL,
  generated_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE salary_slips ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON salary_slips TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON salary_slips TO service_role;

-- Commission rules
CREATE TABLE IF NOT EXISTS commission_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  basis_type text NOT NULL CHECK (basis_type IN ('sale_value','agency_fee','above_profit')),
  calc_type text NOT NULL CHECK (calc_type IN ('percentage','fixed')),
  rate numeric(6,2),
  fixed_amount numeric(14,2),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE commission_rules ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON commission_rules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON commission_rules TO service_role;

-- Commissions
CREATE TABLE IF NOT EXISTS commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  rule_id uuid REFERENCES commission_rules(id) ON DELETE SET NULL,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  basis_amount numeric(14,2) NOT NULL,
  rate numeric(6,2),
  split_share numeric(5,2) NOT NULL DEFAULT 100.00,
  calculated_amount numeric(14,2) NOT NULL,
  status text NOT NULL DEFAULT 'Payable' CHECK (status IN ('Payable','Partially Paid','Paid')),
  paid_amount numeric(14,2) NOT NULL DEFAULT 0,
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON commissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON commissions TO service_role;

-- Reminder jobs
CREATE TABLE IF NOT EXISTS reminder_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  recipient text NOT NULL,
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz,
  result text,
  error text,
  idempotency_key text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE reminder_jobs ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON reminder_jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON reminder_jobs TO service_role;

-- Trash metadata
CREATE TABLE IF NOT EXISTS trash_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_type text NOT NULL,
  record_id uuid NOT NULL,
  record_name text,
  deleted_by uuid REFERENCES auth.users(id),
  delete_reason text,
  deleted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE trash_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON trash_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON trash_items TO service_role;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_prop_status ON properties(approval_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_prop_avail ON properties(availability_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_prop_uploader ON properties(uploader_id);
CREATE INDEX IF NOT EXISTS idx_media_parent ON media_files(parent_type, parent_id);
CREATE INDEX IF NOT EXISTS idx_att_user_date ON attendance_sessions(user_id, check_in DESC);
CREATE INDEX IF NOT EXISTS idx_leave_user ON leave_requests(user_id, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_dw_user_date ON daily_work_logs(user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_fin_date ON finance_entries(txn_date DESC);
CREATE INDEX IF NOT EXISTS idx_fin_type ON finance_entries(type);
CREATE INDEX IF NOT EXISTS idx_pay_date ON payments(payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_com_deal ON commissions(deal_id);
CREATE INDEX IF NOT EXISTS idx_rj_sent ON reminder_jobs(sent_at);
CREATE INDEX IF NOT EXISTS idx_agents_phone ON agents(phone);
CREATE INDEX IF NOT EXISTS idx_agents_area ON agents(area) WHERE deleted_at IS NULL;
