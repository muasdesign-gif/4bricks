DROP POLICY IF EXISTS "messages_select_all" ON public.messages;
DROP POLICY IF EXISTS "messages_select_private" ON public.messages;
CREATE POLICY "messages_select_private"
ON public.messages FOR SELECT TO authenticated
USING (
  public.is_workspace_owner()
  OR sender_id = auth.uid()
  OR recipient_id = auth.uid()
);

DROP POLICY IF EXISTS "messages_insert_sender" ON public.messages;
DROP POLICY IF EXISTS "messages_insert_private" ON public.messages;
CREATE POLICY "messages_insert_private"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND (
    (public.is_workspace_owner() AND recipient_id IS NOT NULL AND recipient_id <> auth.uid())
    OR (NOT public.is_workspace_owner() AND recipient_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO service_role;

DROP POLICY IF EXISTS "notif_select_own" ON public.notifications;
CREATE POLICY "notif_select_own"
ON public.notifications FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notif_update_own" ON public.notifications;
CREATE POLICY "notif_update_own"
ON public.notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notif_delete_own" ON public.notifications;
CREATE POLICY "notif_delete_own"
ON public.notifications FOR DELETE TO authenticated
USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_notifications_user_type_created_at
ON public.notifications (user_id, type, created_at DESC);

CREATE OR REPLACE FUNCTION public.notify_private_message_recipient()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  notification_user_id uuid;
  sender_name text;
BEGIN
  IF NEW.recipient_id IS NOT NULL THEN
    notification_user_id := NEW.recipient_id;
  ELSE
    SELECT id
    INTO notification_user_id
    FROM public.profiles
    WHERE role = 'owner'
    ORDER BY created_at
    LIMIT 1;
  END IF;

  IF notification_user_id IS NULL THEN
    RAISE EXCEPTION 'Cannot route message: no workspace owner profile exists.';
  END IF;

  SELECT COALESCE(NULLIF(full_name, ''), 'a team member')
  INTO sender_name
  FROM public.profiles
  WHERE id = NEW.sender_id;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    notification_user_id,
    'message',
    format('New message from %s', COALESCE(sender_name, 'a team member')),
    left(NEW.text, 500)
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_private_message_recipient() FROM PUBLIC;

DROP TRIGGER IF EXISTS messages_notify_private_recipient ON public.messages;
CREATE TRIGGER messages_notify_private_recipient
AFTER INSERT ON public.messages
FOR EACH ROW
EXECUTE FUNCTION public.notify_private_message_recipient();

DO $$
DECLARE
  table_name text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH table_name IN ARRAY ARRAY['messages', 'notifications'] LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = table_name
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
      END IF;
    END LOOP;
  END IF;
END;
$$;
