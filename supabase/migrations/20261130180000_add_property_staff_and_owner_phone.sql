ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS assigned_staff_id uuid
    REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS owner_phone text;

CREATE INDEX IF NOT EXISTS idx_properties_assigned_staff
  ON public.properties (assigned_staff_id);

NOTIFY pgrst, 'reload schema';
