/*
# Add missing DELETE policy on leads table

1. Problem
- The leads table has RLS enabled with SELECT, INSERT, and UPDATE policies,
  but NO DELETE policy. This means any delete attempt from the frontend
  fails silently with a row-level security error.

2. Fix
- Add a DELETE policy matching the same ownership scope as the SELECT/UPDATE policies:
  the workspace owner OR the user who created the lead OR the agent assigned to it.
- Also add a missing DELETE grant (already present from earlier migration, confirmed
  via security posture, but this ensures it).
*/

GRANT SELECT, INSERT, UPDATE, DELETE ON public.leads TO authenticated;

DROP POLICY IF EXISTS leads_delete_scoped ON public.leads;
CREATE POLICY leads_delete_scoped ON public.leads FOR DELETE
  TO authenticated
  USING (public.is_workspace_owner() OR assigned_to = auth.uid() OR assigned_agent_id = public.current_agent_id() OR created_by = auth.uid());