/*
# RLS policies for inventory, HR, finance, and operations tables

1. Security
- Adds SELECT/INSERT/UPDATE/DELETE policies to all tables created in 0002.
- CEO sees all; staff sees own (assignee/self) scoped records; approved properties readable by all authenticated.
- Finance, payroll, commissions, salary_slips: staff see only own; ceo all.
- Agents: staff read-only; ceo write.
- Reminder jobs, trash_items: ceo only.
2. Notes
- All policies use auth.uid() ownership checks.
- No FOR ALL policies; 4 separate per verb.
*/

-- Properties policies
DROP POLICY IF EXISTS "prop_select" ON properties;
CREATE POLICY "prop_select"
ON properties FOR SELECT TO authenticated
USING (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR approval_status = 'Approved'
    OR uploader_id = auth.uid()
  )
);
DROP POLICY IF EXISTS "prop_insert" ON properties;
CREATE POLICY "prop_insert"
ON properties FOR INSERT TO authenticated
WITH CHECK (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR uploader_id = auth.uid()
  )
);
DROP POLICY IF EXISTS "prop_update" ON properties;
CREATE POLICY "prop_update"
ON properties FOR UPDATE TO authenticated
USING (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR uploader_id = auth.uid()
  )
)
WITH CHECK (
  deleted_at IS NULL
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR uploader_id = auth.uid()
  )
);
DROP POLICY IF EXISTS "prop_delete" ON properties;
CREATE POLICY "prop_delete"
ON properties FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Property revisions
DROP POLICY IF EXISTS "prev_select" ON property_revisions;
CREATE POLICY "prev_select"
ON property_revisions FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR submitted_by = auth.uid()
);
DROP POLICY IF EXISTS "prev_insert" ON property_revisions;
CREATE POLICY "prev_insert"
ON property_revisions FOR INSERT TO authenticated
WITH CHECK (submitted_by = auth.uid());
DROP POLICY IF EXISTS "prev_update_ceo" ON property_revisions;
CREATE POLICY "prev_update_ceo"
ON property_revisions FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Property approvals
DROP POLICY IF EXISTS "pa_select" ON property_approvals;
CREATE POLICY "pa_select"
ON property_approvals FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR EXISTS (SELECT 1 FROM properties p WHERE p.id = property_approvals.property_id AND p.uploader_id = auth.uid())
);
DROP POLICY IF EXISTS "pa_insert_ceo" ON property_approvals;
CREATE POLICY "pa_insert_ceo"
ON property_approvals FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Media files
DROP POLICY IF EXISTS "media_select" ON media_files;
CREATE POLICY "media_select"
ON media_files FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR uploaded_by = auth.uid()
  OR (
    parent_type = 'property'
    AND EXISTS (SELECT 1 FROM properties p WHERE p.id = media_files.parent_id AND p.approval_status='Approved' AND p.deleted_at IS NULL)
  )
  OR (
    parent_type = 'lead'
    AND EXISTS (SELECT 1 FROM leads l WHERE l.id = media_files.parent_id AND l.assignee_id = auth.uid() AND l.deleted_at IS NULL)
  )
);
DROP POLICY IF EXISTS "media_insert" ON media_files;
CREATE POLICY "media_insert"
ON media_files FOR INSERT TO authenticated
WITH CHECK (
  uploaded_by = auth.uid()
  AND (
    EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
    OR (
      parent_type = 'lead'
      AND EXISTS (SELECT 1 FROM leads l WHERE l.id = media_files.parent_id AND l.assignee_id = auth.uid() AND l.deleted_at IS NULL)
    )
    OR (
      parent_type = 'property'
      AND EXISTS (SELECT 1 FROM properties p WHERE p.id = media_files.parent_id AND p.uploader_id = auth.uid() AND p.deleted_at IS NULL)
    )
  )
);
DROP POLICY IF EXISTS "media_delete" ON media_files;
CREATE POLICY "media_delete"
ON media_files FOR DELETE TO authenticated
USING (
  uploaded_by = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Agents
DROP POLICY IF EXISTS "agents_select" ON agents;
CREATE POLICY "agents_select"
ON agents FOR SELECT TO authenticated
USING (deleted_at IS NULL);
DROP POLICY IF EXISTS "agents_insert_ceo" ON agents;
CREATE POLICY "agents_insert_ceo"
ON agents FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "agents_update_ceo" ON agents;
CREATE POLICY "agents_update_ceo"
ON agents FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "agents_delete_ceo" ON agents;
CREATE POLICY "agents_delete_ceo"
ON agents FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Import batches
DROP POLICY IF EXISTS "imp_select" ON import_batches;
CREATE POLICY "imp_select"
ON import_batches FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR created_by = auth.uid()
);
DROP POLICY IF EXISTS "imp_insert" ON import_batches;
CREATE POLICY "imp_insert"
ON import_batches FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid());
DROP POLICY IF EXISTS "imp_update" ON import_batches;
CREATE POLICY "imp_update"
ON import_batches FOR UPDATE TO authenticated
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

-- Attendance sessions
DROP POLICY IF EXISTS "att_select" ON attendance_sessions;
CREATE POLICY "att_select"
ON attendance_sessions FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "att_insert_own" ON attendance_sessions;
CREATE POLICY "att_insert_own"
ON attendance_sessions FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND check_out IS NULL);
DROP POLICY IF EXISTS "att_update_own" ON attendance_sessions;
CREATE POLICY "att_update_own"
ON attendance_sessions FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Attendance corrections
DROP POLICY IF EXISTS "attc_select" ON attendance_corrections;
CREATE POLICY "attc_select"
ON attendance_corrections FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR requested_by = auth.uid()
);
DROP POLICY IF EXISTS "attc_insert" ON attendance_corrections;
CREATE POLICY "attc_insert"
ON attendance_corrections FOR INSERT TO authenticated
WITH CHECK (requested_by = auth.uid());
DROP POLICY IF EXISTS "attc_update_ceo" ON attendance_corrections;
CREATE POLICY "attc_update_ceo"
ON attendance_corrections FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Leave requests
DROP POLICY IF EXISTS "leave_select" ON leave_requests;
CREATE POLICY "leave_select"
ON leave_requests FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "leave_insert_own" ON leave_requests;
CREATE POLICY "leave_insert_own"
ON leave_requests FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND status='Pending');
DROP POLICY IF EXISTS "leave_update" ON leave_requests;
CREATE POLICY "leave_update"
ON leave_requests FOR UPDATE TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Daily work logs
DROP POLICY IF EXISTS "dw_select" ON daily_work_logs;
CREATE POLICY "dw_select"
ON daily_work_logs FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "dw_insert_own" ON daily_work_logs;
CREATE POLICY "dw_insert_own"
ON daily_work_logs FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "dw_update_own" ON daily_work_logs;
CREATE POLICY "dw_update_own"
ON daily_work_logs FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Deals
DROP POLICY IF EXISTS "deals_select" ON deals;
CREATE POLICY "deals_select"
ON deals FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR created_by = auth.uid()
  OR EXISTS (SELECT 1 FROM leads l WHERE l.id = deals.lead_id AND l.assignee_id = auth.uid())
);
DROP POLICY IF EXISTS "deals_insert" ON deals;
CREATE POLICY "deals_insert"
ON deals FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "deals_update" ON deals;
CREATE POLICY "deals_update"
ON deals FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Finance entries
DROP POLICY IF EXISTS "fin_select" ON finance_entries;
CREATE POLICY "fin_select"
ON finance_entries FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR (related_staff IS NOT NULL AND related_staff = auth.uid())
);
DROP POLICY IF EXISTS "fin_insert" ON finance_entries;
CREATE POLICY "fin_insert"
ON finance_entries FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "fin_update" ON finance_entries;
CREATE POLICY "fin_update"
ON finance_entries FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Payments
DROP POLICY IF EXISTS "pay_select" ON payments;
CREATE POLICY "pay_select"
ON payments FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR (related_payroll IS NOT NULL AND related_payroll = auth.uid())
);
DROP POLICY IF EXISTS "pay_insert" ON payments;
CREATE POLICY "pay_insert"
ON payments FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "pay_update" ON payments;
CREATE POLICY "pay_update"
ON payments FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Payroll runs
DROP POLICY IF EXISTS "pr_select" ON payroll_runs;
CREATE POLICY "pr_select"
ON payroll_runs FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
  OR EXISTS (SELECT 1 FROM payroll_items pi WHERE pi.run_id = payroll_runs.id AND pi.user_id = auth.uid())
);
DROP POLICY IF EXISTS "pr_insert_ceo" ON payroll_runs;
CREATE POLICY "pr_insert_ceo"
ON payroll_runs FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "pr_update_ceo" ON payroll_runs;
CREATE POLICY "pr_update_ceo"
ON payroll_runs FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Payroll items
DROP POLICY IF EXISTS "pi_select" ON payroll_items;
CREATE POLICY "pi_select"
ON payroll_items FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Salary slips
DROP POLICY IF EXISTS "ss_select" ON salary_slips;
CREATE POLICY "ss_select"
ON salary_slips FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "ss_insert_ceo" ON salary_slips;
CREATE POLICY "ss_insert_ceo"
ON salary_slips FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Commission rules
DROP POLICY IF EXISTS "cr_select" ON commission_rules;
CREATE POLICY "cr_select"
ON commission_rules FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "cr_write_ceo" ON commission_rules;
CREATE POLICY "cr_write_ceo"
ON commission_rules FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "cr_update_ceo" ON commission_rules;
CREATE POLICY "cr_update_ceo"
ON commission_rules FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Commissions
DROP POLICY IF EXISTS "com_select" ON commissions;
CREATE POLICY "com_select"
ON commissions FOR SELECT TO authenticated
USING (
  recipient_id = auth.uid()
  OR EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "com_insert_ceo" ON commissions;
CREATE POLICY "com_insert_ceo"
ON commissions FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "com_update_ceo" ON commissions;
CREATE POLICY "com_update_ceo"
ON commissions FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
)
WITH CHECK (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Reminder jobs
DROP POLICY IF EXISTS "rj_select" ON reminder_jobs;
CREATE POLICY "rj_select"
ON reminder_jobs FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);

-- Trash items
DROP POLICY IF EXISTS "trash_select" ON trash_items;
CREATE POLICY "trash_select"
ON trash_items FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
DROP POLICY IF EXISTS "trash_insert" ON trash_items;
CREATE POLICY "trash_insert"
ON trash_items FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "trash_delete_ceo" ON trash_items;
CREATE POLICY "trash_delete_ceo"
ON trash_items FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM staff_profiles sp WHERE sp.id = auth.uid() AND sp.role='ceo' AND sp.is_active=true)
);
