
SELECT UPPER(TRIM(batch)) AS batch,
       UPPER(TRIM(roll_no)) AS roll_no,
       COUNT(*) AS duplicate_count,
       ARRAY_AGG(id ORDER BY id) AS student_ids
FROM public.students
WHERE roll_no IS NOT NULL AND TRIM(roll_no) <> ''
  AND batch IS NOT NULL AND TRIM(batch) <> ''
GROUP BY UPPER(TRIM(batch)), UPPER(TRIM(roll_no))
HAVING COUNT(*) > 1;

