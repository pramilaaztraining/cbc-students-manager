BEGIN;

DROP INDEX IF EXISTS public.uq_exam_submission_student_subject;

ALTER TABLE public.exam_submissions
  ALTER COLUMN student_id TYPE integer
  USING NULLIF(BTRIM(student_id::text), '')::integer;

CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_submission_student_subject
  ON public.exam_submissions (student_id, LOWER(BTRIM(subject::text)));

CREATE INDEX IF NOT EXISTS idx_exam_submissions_student_id
  ON public.exam_submissions (student_id);

ALTER TABLE public.exam_submissions
  DROP CONSTRAINT IF EXISTS exam_submissions_student_id_fkey;

ALTER TABLE public.exam_submissions
  ADD CONSTRAINT exam_submissions_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES public.students(id)
  ON DELETE CASCADE;

COMMIT;
