-- 1. Check the roles table to confirm the exact id for 'admin'
SELECT * FROM public.roles;

-- 2. Check existing rows in public.app_users
SELECT id, email, full_name, is_anonymous, role_id, is_active, created_at
FROM public.app_users
ORDER BY id DESC;

-- 3. Promote your existing account(s) to admin using the admin role's id
UPDATE public.app_users
SET role_id = (SELECT id FROM public.roles WHERE LOWER(name) = 'admin' LIMIT 1),
    is_active = TRUE
WHERE LOWER(email) IN (
  LOWER('cbc4abc@gmail.com'),
  LOWER('pramilaaztraining@gmail.com')
)
RETURNING id, email, full_name, role_id, is_active;