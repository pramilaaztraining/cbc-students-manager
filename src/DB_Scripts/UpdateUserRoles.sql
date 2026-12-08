BEGIN;

-- 1. Assign ADMIN (role_id = 1, role = 'admin')
UPDATE public.app_users
SET role_id = 1,
    role    = 'admin'
WHERE LOWER(email) IN (
    'cbc4abc@gmail.com',
    'pramila@cbc.com',
	'pramilaaztraining@gmail.com'
);

-- 2. Assign MODERATOR (role_id = 3, role = 'moderator')
UPDATE public.app_users
SET role_id = 3,
    role    = 'moderator'
WHERE LOWER(email) IN (
    'moderator@cbc.com'
);

-- 3. Assign FACULTY (role_id = 6, role = 'faculty')
UPDATE public.app_users
SET role_id = 6,
    role    = 'faculty'
WHERE LOWER(email) IN (
    'Pramila Testing'
);

-- 4. Assign STUDENT (role_id = 7, role = 'student') to all remaining non-anonymous users
UPDATE public.app_users
SET role_id = 7,
    role    = 'student'
WHERE COALESCE(is_anonymous, false) = false
  AND LOWER(COALESCE(email, '')) NOT IN (
      'cbc4abc@gmail.com',
      'pramila@cbc.com',
      'moderator@cbc.com',
      'faculty@cbc.com',
	  'pramilaaztraining@gmail.com'
  );

-- 5. Keep Anonymous / Guest accounts aligned (role_id = 4, role = 'anonymous')
UPDATE public.app_users
SET role_id = 4,
    role    = 'anonymous'
WHERE COALESCE(is_anonymous, false) = true;

COMMIT;

-- Verify updated assignments
SELECT id, email, full_name, is_anonymous, role_id, role
FROM public.app_users --where full_name ='Guest User' 
ORDER BY id;