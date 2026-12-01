DROP POLICY IF EXISTS "properties_select_members" ON public.properties;
CREATE POLICY "properties_select_members"
ON public.properties FOR SELECT TO authenticated
USING (approved = true OR public.is_workspace_owner());
