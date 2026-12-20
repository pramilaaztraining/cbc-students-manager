BEGIN;

-- 1. Roles: enforce uniqueness & audit timestamp
ALTER TABLE public.roles
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS uq_roles_name_lower
  ON public.roles (lower(name));

-- 2. Admission statuses: enforce code uniqueness & step ordering
CREATE UNIQUE INDEX IF NOT EXISTS uq_admission_statuses_code
  ON public.admission_statuses (lower(code));

-- 3. app_users: standardize timestamp & remove redundant role string after backfill
ALTER TABLE public.app_users
  ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC';

CREATE UNIQUE INDEX IF NOT EXISTS uq_app_users_email_lower
  ON public.app_users (lower(email))
  WHERE email IS NOT NULL;

-- Backfill role_id from role text if any rows are missing role_id
UPDATE public.app_users u
SET role_id = r.id
FROM public.roles r
WHERE u.role_id IS NULL
  AND u.role IS NOT NULL
  AND lower(r.name) = lower(u.role);

-- Add FK if not already present (verify name/existence first)
ALTER TABLE public.app_users
  ADD CONSTRAINT fk_app_users_role
  FOREIGN KEY (role_id) REFERENCES public.roles(id)
  ON UPDATE CASCADE ON DELETE RESTRICT;

-- Guard anonymous vs authenticated user fields
ALTER TABLE public.app_users
  ADD CONSTRAINT chk_app_users_anon_identity
  CHECK (
    (is_anonymous = true  AND anonymous_id IS NOT NULL)
    OR
    (is_anonymous = false AND email IS NOT NULL)
  );

-- Once app code reads role via JOIN roles, drop the redundant column:
-- ALTER TABLE public.app_users DROP COLUMN role;

-- 4. profiles: align ownership & add audit column
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS app_user_id integer UNIQUE REFERENCES public.app_users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

COMMIT;


-----------=========================================----------

-- Check for role_id / role mismatches before dropping app_users.role
SELECT u.id, u.email, u.role_id, u.role AS legacy_role, r.name AS roles_name
FROM public.app_users u
LEFT JOIN public.roles r ON r.id = u.role_id
WHERE u.role IS DISTINCT FROM r.name;