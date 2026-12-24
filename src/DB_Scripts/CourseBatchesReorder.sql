--------1. Get the Production/Preview Connection String
---------Open Vercel Dashboard → Project → Settings → Environment Variables (or Storage → Neon), 
------and copy the production DATABASE_URL (with sslmode=require).

------------Alternatively, open the Neon SQL Editor for the branch linked to your Vercel deployment so you're guaranteed to hit the right database/branch.


-------2. Run the Reset Script on Neon (Vercel DB)
----Make sure you want to wipe existing production/preview students, batches, courses, 
-----and cascaded child tables first (if you have real data there, export/backup first).


psql "$NEON_DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;

TRUNCATE TABLE
  public.students,
  public.batches,
  public.courses
RESTART IDENTITY CASCADE;

INSERT INTO public.courses (
  track_key,
  course_name,
  title,
  subtitle,
  course_aliases,
  display_order,
  is_active
)
VALUES
  (
    'btc',
    'BTC',
    'BTC (Bible Training Course)',
    '12 Core Foundation Subjects',
    ARRAY['BTC', 'Bible Training Course']::text[],
    1,
    TRUE
  ),
  (
    'dth',
    'D.Th',
    'D.Th Subjects',
    'First Year & Second Year',
    ARRAY['D.Th', 'DTH']::text[],
    2,
    TRUE
  ),
  (
    'mdiv_mmin',
    'M.Min / M.Div',
    'M.Min / M.Div Subjects',
    'First Year & Second Year',
    ARRAY['M.Min', 'M.Div', 'M.Min / M.Div']::text[],
    3,
    TRUE
  ),
  (
    'bth',
    'B.Th',
    'B.Th Subjects',
    'First Year & Second Year',
    ARRAY['B.Th', 'BTH']::text[],
    4,
    TRUE
  ),
  (
    'mth',
    'M.Th',
    'M.Th Subjects',
    'First Year & Second Year',
    ARRAY['M.Th', 'MTH']::text[],
    5,
    TRUE
  );

INSERT INTO public.batches (
  batch_code,
  batch_name,
  course_code,
  course_id,
  status,
  is_active,
  is_closed
)
SELECT
  'BATCH-' || n,
  'Batch ' || n,
  'BTC',
  c.id,
  CASE WHEN n <= 7 THEN 'closed' ELSE 'open' END,
  TRUE,
  CASE WHEN n <= 7 THEN TRUE ELSE FALSE END
FROM generate_series(1, 20) AS n
CROSS JOIN (
  SELECT id
  FROM public.courses
  WHERE track_key = 'btc'
  LIMIT 1
) AS c;

COMMIT;
SQL


---3. Verify & Check Branch Parity
--Run a quick count/ID check against Neon:

SELECT id, track_key, course_name, display_order FROM public.courses ORDER BY id;
SELECT id, batch_code, batch_name, course_id, status FROM public.batches ORDER BY id LIMIT 10;