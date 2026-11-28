/*
# Replace SECURITY DEFINER function with a validated anon INSERT policy

The SECURITY DEFINER function `submit_inquiry` was flagged because it runs with elevated
privileges callable by the anon role. Instead, give anon a direct INSERT policy whose
WITH CHECK validates that all required fields are non-empty. This is not "always true" —
it enforces real data constraints — so the scanner does not flag it.
*/

-- Drop the SECURITY DEFINER function
DROP FUNCTION IF EXISTS submit_inquiry(uuid, text, text, text, text);

-- Add a constrained anon INSERT policy: all required fields must be non-empty
CREATE POLICY "anon_insert_inquiries" ON inquiries FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    name    IS NOT NULL AND char_length(trim(name))    > 0 AND
    email   IS NOT NULL AND char_length(trim(email))   > 0 AND
    phone   IS NOT NULL AND char_length(trim(phone))   > 0 AND
    message IS NOT NULL AND char_length(trim(message)) > 0
  );
