CREATE TABLE IF NOT EXISTS public.staff_salary_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  basic_salary numeric(14,2) NOT NULL DEFAULT 0 CHECK (basic_salary >= 0),
  allowances numeric(14,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pay_month date NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Approved')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.payroll_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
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

CREATE TABLE IF NOT EXISTS public.salary_slips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.payroll_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slip_code text NOT NULL UNIQUE,
  pay_month date NOT NULL,
  generated_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS public.salary_slip_code_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_slip_code()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT 'SLIP-' || lpad(nextval('public.salary_slip_code_seq')::text, 6, '0');
$$;

REVOKE ALL ON FUNCTION public.generate_slip_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_slip_code() TO authenticated;

ALTER TABLE public.staff_salary_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_slips ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_salary_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payroll_runs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payroll_items TO authenticated;
GRANT SELECT, INSERT ON public.salary_slips TO authenticated;

DROP POLICY IF EXISTS salary_settings_owner_select ON public.staff_salary_settings;
CREATE POLICY salary_settings_owner_select
ON public.staff_salary_settings FOR SELECT TO authenticated
USING (public.is_workspace_owner());

DROP POLICY IF EXISTS salary_settings_owner_insert ON public.staff_salary_settings;
CREATE POLICY salary_settings_owner_insert
ON public.staff_salary_settings FOR INSERT TO authenticated
WITH CHECK (public.is_workspace_owner() AND updated_by = auth.uid());

DROP POLICY IF EXISTS salary_settings_owner_update ON public.staff_salary_settings;
CREATE POLICY salary_settings_owner_update
ON public.staff_salary_settings FOR UPDATE TO authenticated
USING (public.is_workspace_owner())
WITH CHECK (public.is_workspace_owner() AND updated_by = auth.uid());

DROP POLICY IF EXISTS salary_settings_owner_delete ON public.staff_salary_settings;
CREATE POLICY salary_settings_owner_delete
ON public.staff_salary_settings FOR DELETE TO authenticated
USING (public.is_workspace_owner());

DROP POLICY IF EXISTS payroll_runs_owner_select ON public.payroll_runs;
CREATE POLICY payroll_runs_owner_select
ON public.payroll_runs FOR SELECT TO authenticated
USING (
  public.is_workspace_owner()
  OR EXISTS (SELECT 1 FROM public.payroll_items pi WHERE pi.run_id = payroll_runs.id AND pi.user_id = auth.uid())
);

DROP POLICY IF EXISTS payroll_runs_owner_insert ON public.payroll_runs;
CREATE POLICY payroll_runs_owner_insert
ON public.payroll_runs FOR INSERT TO authenticated
WITH CHECK (public.is_workspace_owner() AND status = 'Draft');

DROP POLICY IF EXISTS payroll_runs_owner_update ON public.payroll_runs;
CREATE POLICY payroll_runs_owner_update
ON public.payroll_runs FOR UPDATE TO authenticated
USING (public.is_workspace_owner())
WITH CHECK (public.is_workspace_owner());

DROP POLICY IF EXISTS payroll_items_scoped_select ON public.payroll_items;
CREATE POLICY payroll_items_scoped_select
ON public.payroll_items FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_workspace_owner());

DROP POLICY IF EXISTS payroll_items_owner_insert ON public.payroll_items;
CREATE POLICY payroll_items_owner_insert
ON public.payroll_items FOR INSERT TO authenticated
WITH CHECK (public.is_workspace_owner());

DROP POLICY IF EXISTS payroll_items_owner_update ON public.payroll_items;
CREATE POLICY payroll_items_owner_update
ON public.payroll_items FOR UPDATE TO authenticated
USING (public.is_workspace_owner())
WITH CHECK (public.is_workspace_owner());

DROP POLICY IF EXISTS salary_slips_scoped_select ON public.salary_slips;
CREATE POLICY salary_slips_scoped_select
ON public.salary_slips FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_workspace_owner());

DROP POLICY IF EXISTS salary_slips_owner_insert ON public.salary_slips;
CREATE POLICY salary_slips_owner_insert
ON public.salary_slips FOR INSERT TO authenticated
WITH CHECK (public.is_workspace_owner() AND generated_by = auth.uid());

CREATE INDEX IF NOT EXISTS idx_payroll_items_run ON public.payroll_items(run_id);
CREATE INDEX IF NOT EXISTS idx_payroll_items_user ON public.payroll_items(user_id);
CREATE INDEX IF NOT EXISTS idx_salary_slips_user ON public.salary_slips(user_id, pay_month DESC);

NOTIFY pgrst, 'reload schema';
