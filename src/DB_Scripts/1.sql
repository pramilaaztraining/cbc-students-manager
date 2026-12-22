BEGIN;

-- 1. Missing child tables only
CREATE TABLE IF NOT EXISTS public.student_addresses (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    address_type VARCHAR(30) NOT NULL DEFAULT 'permanent',
    address_line TEXT,
    town VARCHAR(120),
    city VARCHAR(120),
    district VARCHAR(255),
    state VARCHAR(120),
    country VARCHAR(100),
    pin_code VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE (student_id, address_type)
);

CREATE TABLE IF NOT EXISTS public.student_family_members (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    relationship VARCHAR(30) NOT NULL, -- father, mother, spouse
    full_name VARCHAR(150) NOT NULL,
    occupation VARCHAR(150),
    marital_status VARCHAR(30),
    children_count INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admission_reviews (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    application_received VARCHAR(150),
    application_fee_received VARCHAR(150),
    photograph_received VARCHAR(150),
    reviewed_by VARCHAR(150),
    decision VARCHAR(30),
    decision_date DATE,
    remarks TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_qualifications (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    qualification_data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS public.student_interests (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    interest_data JSONB NOT NULL
);

-- 2. Alter students to add normalized FK columns (no drops yet)
ALTER TABLE public.students
    ADD COLUMN IF NOT EXISTS course_id INTEGER REFERENCES public.courses(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS batch_id INTEGER REFERENCES public.batches(id) ON DELETE RESTRICT;

-- Add FK on admission_status_id if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'students_admission_status_id_fkey'
    ) THEN
        ALTER TABLE public.students
            ADD CONSTRAINT students_admission_status_id_fkey
            FOREIGN KEY (admission_status_id) REFERENCES public.admission_statuses(id);
    END IF;
END $$;

-- Add FK on created_by_user_id -> app_users(id) if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'students_created_by_user_id_fkey'
    ) THEN
        ALTER TABLE public.students
            ADD CONSTRAINT students_created_by_user_id_fkey
            FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);
    END IF;
END $$;

-- 3. Backfill course_id & batch_id from existing text columns
UPDATE public.students s
SET course_id = c.id
FROM public.courses c
WHERE s.course_id IS NULL
  AND s.course IS NOT NULL
  AND (
      LOWER(TRIM(s.course)) = LOWER(c.course_name)
      OR LOWER(TRIM(s.course)) = LOWER(c.track_key)
      OR TRIM(s.course) = ANY(c.course_aliases)
  );

UPDATE public.students s
SET batch_id = b.id
FROM public.batches b
WHERE s.batch_id IS NULL
  AND s.batch IS NOT NULL
  AND (
      LOWER(TRIM(s.batch)) = LOWER(b.batch_code)
      OR LOWER(TRIM(s.batch)) = LOWER(b.batch_name)
  );

-- 4. Backfill addresses, family, and admission reviews
INSERT INTO public.student_addresses (
    student_id, address_type, address_line, town, city, district, state, country, pin_code
)
SELECT
    id, 'permanent', permanent_address, town, city, district, state, country, pin_code
FROM public.students
ON CONFLICT (student_id, address_type) DO NOTHING;

INSERT INTO public.student_family_members (student_id, relationship, full_name, occupation, marital_status, children_count)
SELECT id, 'father', father_name, NULL, marital_status, children_count
FROM public.students
WHERE father_name IS NOT NULL AND TRIM(father_name) <> '';

INSERT INTO public.student_family_members (student_id, relationship, full_name, occupation, marital_status, children_count)
SELECT id, 'mother', mother_name, NULL, marital_status, children_count
FROM public.students
WHERE mother_name IS NOT NULL AND TRIM(mother_name) <> '';

INSERT INTO public.student_family_members (student_id, relationship, full_name, occupation, marital_status, children_count)
SELECT id, 'spouse', spouse_name, spouse_occupation, marital_status, children_count
FROM public.students
WHERE spouse_name IS NOT NULL AND TRIM(spouse_name) <> '';

INSERT INTO public.admission_reviews (
    student_id, application_received, application_fee_received, photograph_received,
    reviewed_by, decision, decision_date, remarks
)
SELECT
    id, office_application_received, office_application_fee_received, office_photograph_received,
    office_reviewed_by, office_decision, office_decision_date, office_remarks
FROM public.students
WHERE COALESCE(
    office_application_received, office_application_fee_received, office_photograph_received,
    office_reviewed_by, office_decision, office_remarks
) IS NOT NULL;

COMMIT;