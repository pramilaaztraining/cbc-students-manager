BEGIN;

ALTER TABLE public.students DISABLE TRIGGER USER;

UPDATE public.students
SET roll_no = NULL;

WITH base AS (
  SELECT
    id,
    UPPER(TRIM(batch)) AS idx_batch,
    CASE
      WHEN REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g') LIKE 'BTC%' THEN 'BTC'
      WHEN REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g') LIKE 'DTH%' THEN 'DTH'
      WHEN REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g') LIKE 'BTH%' THEN 'BTH'
      WHEN REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g') LIKE 'MMIN%' THEN 'MMIN'
      WHEN REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g') LIKE 'MDIV%' THEN 'MDIV'
      WHEN REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g') LIKE 'MTH%' THEN 'MTH'
      ELSE COALESCE(NULLIF(REGEXP_REPLACE(UPPER(TRIM(COALESCE(course, ''))), '[^A-Z0-9]', '', 'g'), ''), 'GEN')
    END AS course_code,
    LPAD(
      COALESCE(NULLIF(REGEXP_REPLACE(batch, '[^0-9]', '', 'g'), ''), '0'),
      2,
      '0'
    ) AS batch_num
  FROM public.students
  WHERE batch IS NOT NULL
    AND TRIM(batch) <> ''
),
numbered AS (
  SELECT
    id,
    idx_batch,
    course_code || '_' || batch_num || '_' || LPAD(
      ROW_NUMBER() OVER (
        PARTITION BY idx_batch, course_code, batch_num
        ORDER BY id ASC
      )::text,
      2,
      '0'
    ) AS candidate_roll
  FROM base
),
deduped AS (
  SELECT
    id,
    CASE
      WHEN ROW_NUMBER() OVER (PARTITION BY idx_batch, UPPER(TRIM(candidate_roll)) ORDER BY id ASC) = 1
        THEN candidate_roll
      ELSE candidate_roll || '_' || id::text
    END AS final_roll
  FROM numbered
)
UPDATE public.students s
SET roll_no = d.final_roll
FROM deduped d
WHERE s.id = d.id;

ALTER TABLE public.students ENABLE TRIGGER USER;

COMMIT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_batch_roll_no
ON public.students (UPPER(TRIM(batch)), UPPER(TRIM(roll_no)))
WHERE roll_no IS NOT NULL AND TRIM(roll_no) <> ''
  AND batch IS NOT NULL AND TRIM(batch) <> '';