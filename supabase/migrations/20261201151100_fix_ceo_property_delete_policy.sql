DROP POLICY IF EXISTS "prop_delete" ON public.properties;
CREATE POLICY "prop_delete"
ON public.properties FOR DELETE TO authenticated
USING (
  public.is_workspace_owner()
  OR EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    WHERE sp.id = auth.uid()
      AND sp.role = 'ceo'
      AND sp.is_active = true
  )
);
