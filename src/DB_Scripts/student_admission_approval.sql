-- ============================================================================
-- @file student_admission_approval.sql
-- @description Backfills already-admitted students to 'Approved' and keeps
--              office_decision synced as 'Approved' when a student is admitted
--              into a batch (unless explicitly marked 'Rejected').
-- ============================================================================

-- 1. One-time backfill for existing admitted students
UPDATE students
SET
  office_decision = 'Approved',
  office_decision_date = COALESCE(
    NULLIF(TRIM(office_decision_date), ''),
    TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD')
  )
WHERE
  (is_batch_admitted = TRUE OR COALESCE(TRIM(batch), '') ~* '^batch\s*[1-7]$')
  AND COALESCE(TRIM(office_decision), '') IN ('', 'Pending');

-- 2. Trigger function for automatic sync on insert or update
CREATE OR REPLACE FUNCTION sync_admitted_student_decision()
RETURNS TRIGGER AS $$
BEGIN
  IF (
    NEW.is_batch_admitted = TRUE
    OR COALESCE(TRIM(NEW.batch), '') ~* '^batch\s*[1-7]$'
  ) AND COALESCE(TRIM(NEW.office_decision), '') <> 'Rejected' THEN
    NEW.office_decision := 'Approved';
    IF COALESCE(TRIM(NEW.office_decision_date), '') = '' THEN
      NEW.office_decision_date := TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD');
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Attach trigger to the students table
DROP TRIGGER IF EXISTS trg_sync_admitted_student_decision ON students;

CREATE TRIGGER trg_sync_admitted_student_decision
BEFORE INSERT OR UPDATE OF is_batch_admitted, batch, office_decision ON students
FOR EACH ROW
EXECUTE FUNCTION sync_admitted_student_decision();