-- 1. Lookup table for all lifecycle stages
CREATE TABLE IF NOT EXISTS public.admission_statuses (
  id SERIAL PRIMARY KEY,
  code VARCHAR(40) UNIQUE NOT NULL,
  label_en VARCHAR(100) NOT NULL,
  label_te VARCHAR(120) NOT NULL,
  description TEXT DEFAULT '',
  badge_variant VARCHAR(30) NOT NULL DEFAULT 'neutral',
  step_order INT NOT NULL DEFAULT 1,
  can_access_portal BOOLEAN NOT NULL DEFAULT TRUE,
  can_take_exam BOOLEAN NOT NULL DEFAULT FALSE,
  is_read_only BOOLEAN NOT NULL DEFAULT FALSE,
  is_terminal BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Seed the 10 lifecycle statuses idempotently
INSERT INTO public.admission_statuses (
  code, label_en, label_te, description, badge_variant,
  step_order, can_access_portal, can_take_exam, is_read_only, is_terminal
)
VALUES
  ('DRAFT', 'Saved Draft', 'డ్రాఫ్ట్', 'Application saved partially by applicant', 'neutral', 1, TRUE, FALSE, FALSE, FALSE),
  ('PENDING_ADMISSION', 'Pending Admission', 'అడ్మిషన్ పెండింగ్', 'Submitted and awaiting admin document verification', 'warning', 2, TRUE, FALSE, FALSE, FALSE),
  ('DOCS_REQUIRED', 'Corrections Needed', 'సవరణ అవసరం', 'Admin requested re-upload or correction of documents', 'danger', 3, TRUE, FALSE, FALSE, FALSE),
  ('ADMITTED_FEE_PENDING', 'Admitted (Fee Pending)', 'ఫీజు పెండింగ్', 'Approved for paid course; awaiting 1st fee installment or waiver', 'info', 4, TRUE, FALSE, FALSE, FALSE),
  ('ACTIVE_ENROLLED', 'Active / Enrolled', 'చురుకైన విద్యార్థి', 'Roll number active; attending classes, devotions, and evaluations', 'primary', 5, TRUE, FALSE, FALSE, FALSE),
  ('EXAM_ELIGIBLE', 'Exam Eligible', 'పరీక్షకు అర్హులు', 'Attendance, notes, and fee dues cleared for semester exams', 'success', 6, TRUE, TRUE, FALSE, FALSE),
  ('EXAM_COMPLETED', 'Exams Completed', 'పరీక్షలు పూర్తయ్యాయి', 'Semester exams submitted and scores locked', 'info', 7, TRUE, FALSE, FALSE, FALSE),
  ('GRADUATION_CLEARED', 'Ready for Graduation', 'పట్టాకు సిద్ధం', 'All semesters passed and cleared for convocation', 'purple', 8, TRUE, FALSE, FALSE, FALSE),
  ('PASSED_OUT', 'Passed Out / Alumni', 'ఉత్తీర్ణులయ్యారు', 'Graduated from college; portal switched to read-only alumni mode', 'teal', 9, TRUE, FALSE, TRUE, TRUE),
  ('ON_HOLD', 'On Hold / Discontinued', 'నిలిపివేయబడింది', 'Enrollment paused or discontinued by administration', 'muted', 10, FALSE, FALSE, TRUE, TRUE)
ON CONFLICT (code) DO UPDATE SET
  label_en = EXCLUDED.label_en,
  label_te = EXCLUDED.label_te,
  description = EXCLUDED.description,
  badge_variant = EXCLUDED.badge_variant,
  step_order = EXCLUDED.step_order,
  can_access_portal = EXCLUDED.can_access_portal,
  can_take_exam = EXCLUDED.can_take_exam,
  is_read_only = EXCLUDED.is_read_only,
  is_terminal = EXCLUDED.is_terminal;

-- 3. Link public.students to admission_statuses via foreign key
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS admission_status_id INT
    REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS status_remarks TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS graduated_at TIMESTAMPTZ;

-- Default existing/new students to PENDING_ADMISSION (id of 'PENDING_ADMISSION')
UPDATE public.students
SET admission_status_id = (
  SELECT id FROM public.admission_statuses WHERE code = 'PENDING_ADMISSION' LIMIT 1
)
WHERE admission_status_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_students_admission_status_id
  ON public.students(admission_status_id);

-- 4. Optional audit trail for every status change
CREATE TABLE IF NOT EXISTS public.student_status_history (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  from_status_id INT REFERENCES public.admission_statuses(id),
  to_status_id INT NOT NULL REFERENCES public.admission_statuses(id),
  changed_by VARCHAR(160) DEFAULT 'System',
  remarks TEXT DEFAULT '',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);