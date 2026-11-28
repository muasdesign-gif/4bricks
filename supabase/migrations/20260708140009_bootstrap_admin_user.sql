-- Bootstrap the admin user so RLS write policies pass.
-- All write policies check: EXISTS (SELECT 1 FROM admin_users WHERE user_id = auth.uid())
-- The admin account exists in auth.users but was never seeded into admin_users.
INSERT INTO admin_users (user_id)
VALUES ('9d47b9c2-cb63-45fe-a644-d9fe56478676')
ON CONFLICT (user_id) DO NOTHING;
