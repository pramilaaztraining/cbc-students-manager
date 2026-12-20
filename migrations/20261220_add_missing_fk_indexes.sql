BEGIN;

CREATE INDEX IF NOT EXISTS idx_course_subjects_section_key
  ON public.course_subjects (section_key);

CREATE INDEX IF NOT EXISTS idx_examination_scores_student_id
  ON public.examination_scores (student_id);

CREATE INDEX IF NOT EXISTS idx_nt_books_division_id
  ON public.nt_books (division_id);

CREATE INDEX IF NOT EXISTS idx_ot_books_division_id
  ON public.ot_books (division_id);

CREATE INDEX IF NOT EXISTS idx_student_fee_installments_semester_fee_id
  ON public.student_fee_installments (semester_fee_id);

CREATE INDEX IF NOT EXISTS idx_student_fee_installments_student_id
  ON public.student_fee_installments (student_id);

CREATE INDEX IF NOT EXISTS idx_student_status_history_from_status_id
  ON public.student_status_history (from_status_id);

CREATE INDEX IF NOT EXISTS idx_student_status_history_student_id
  ON public.student_status_history (student_id);

CREATE INDEX IF NOT EXISTS idx_student_status_history_to_status_id
  ON public.student_status_history (to_status_id);

CREATE INDEX IF NOT EXISTS idx_topical_division_items_division_id
  ON public.topical_division_items (division_id);

COMMIT;
