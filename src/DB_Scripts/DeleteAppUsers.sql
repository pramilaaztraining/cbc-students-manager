BEGIN;

DELETE FROM public.app_users
WHERE email IS NULL
   OR LOWER(TRIM(email)) NOT IN (
       'pramila@cbc.com',
       'cbc4abc@gmail.com',
       'pramilaaztraining@gmail.com',
       'kirandavid@gmail.com'
   );

COMMIT;

-- Verify remaining rows
SELECT id, email, full_name, is_anonymous, role_id, role
FROM public.app_users
ORDER BY id;