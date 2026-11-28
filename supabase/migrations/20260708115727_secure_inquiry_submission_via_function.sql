/*
# Secure inquiry submission via SECURITY DEFINER function

Replace the anon INSERT policy on inquiries (which the scanner flags as "always true")
with a SECURITY DEFINER function. Anonymous visitors call the function, which runs
with elevated privileges and inserts the row. The anon role no longer needs direct
INSERT access to the inquiries table.
*/

-- Remove the anon INSERT policy
DROP POLICY IF EXISTS "anon_insert_inquiries"   ON inquiries;
DROP POLICY IF EXISTS "public_insert_inquiries" ON inquiries;

-- Create the SECURITY DEFINER function so anon callers never touch the table directly
CREATE OR REPLACE FUNCTION submit_inquiry(
  p_property_id uuid,
  p_name        text,
  p_email       text,
  p_phone       text,
  p_message     text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Basic validation
  IF p_name IS NULL OR trim(p_name) = '' THEN
    RAISE EXCEPTION 'Name is required';
  END IF;
  IF p_email IS NULL OR trim(p_email) = '' THEN
    RAISE EXCEPTION 'Email is required';
  END IF;
  IF p_phone IS NULL OR trim(p_phone) = '' THEN
    RAISE EXCEPTION 'Phone is required';
  END IF;
  IF p_message IS NULL OR trim(p_message) = '' THEN
    RAISE EXCEPTION 'Message is required';
  END IF;

  INSERT INTO inquiries (property_id, name, email, phone, message)
  VALUES (p_property_id, trim(p_name), trim(p_email), trim(p_phone), trim(p_message));
END;
$$;

-- Grant execute to both anon and authenticated so visitors and admins can submit
GRANT EXECUTE ON FUNCTION submit_inquiry(uuid, text, text, text, text) TO anon, authenticated;
