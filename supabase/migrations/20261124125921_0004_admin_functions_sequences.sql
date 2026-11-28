/*
# Admin functions and ID sequences

1. New Functions
- `is_ceo()`: returns true if current user is an active ceo. Helper for policies/RPC.
- `generate_lead_code()`: returns next readable lead code like LEAD-0001.
- `generate_txn_code(prefix)`: returns next transaction code with given prefix.
- `generate_payment_code()`: returns next payment code.
- `generate_deal_code()`: returns next deal code.
- `generate_property_ref()`: returns next property reference.
- `generate_agent_code()`: returns next agent code.
- `generate_slip_code()`: returns next salary slip code.
2. Security
- is_ceo SECURITY INVOKER (used in policies). EXECUTE to authenticated.
- generate_* functions SECURITY INVOKER, EXECUTE to authenticated (they only produce codes; uniqueness enforced by table constraint).
3. Notes
- Uses sequences for stable monotonic counters.
*/

CREATE SEQUENCE IF NOT EXISTS lead_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS txn_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS payment_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS deal_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS property_ref_seq START 1;
CREATE SEQUENCE IF NOT EXISTS agent_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS slip_code_seq START 1;

CREATE OR REPLACE FUNCTION is_ceo()
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM staff_profiles
    WHERE id = auth.uid() AND role = 'ceo' AND is_active = true
  );
$$;

REVOKE EXECUTE ON FUNCTION is_ceo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_ceo() TO authenticated;

CREATE OR REPLACE FUNCTION generate_lead_code()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT 'LEAD-' || lpad(nextval('lead_code_seq')::text, 5, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_lead_code() TO authenticated;

CREATE OR REPLACE FUNCTION generate_txn_code(prefix text DEFAULT 'TXN')
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT upper(prefix) || '-' || lpad(nextval('txn_code_seq')::text, 6, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_txn_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION generate_payment_code()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT 'PAY-' || lpad(nextval('payment_code_seq')::text, 6, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_payment_code() TO authenticated;

CREATE OR REPLACE FUNCTION generate_deal_code()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT 'DEAL-' || lpad(nextval('deal_code_seq')::text, 5, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_deal_code() TO authenticated;

CREATE OR REPLACE FUNCTION generate_property_ref()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT 'PROP-' || lpad(nextval('property_ref_seq')::text, 5, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_property_ref() TO authenticated;

CREATE OR REPLACE FUNCTION generate_agent_code()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT 'AGT-' || lpad(nextval('agent_code_seq')::text, 5, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_agent_code() TO authenticated;

CREATE OR REPLACE FUNCTION generate_slip_code()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
VOLATILE
AS $$
  SELECT 'SLIP-' || lpad(nextval('slip_code_seq')::text, 6, '0');
$$;

GRANT EXECUTE ON FUNCTION generate_slip_code() TO authenticated;
