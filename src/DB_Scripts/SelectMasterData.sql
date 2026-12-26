SELECT id, track_key, course_name, display_order, is_active
FROM public.courses
ORDER BY id;

SELECT id, batch_code, batch_name, course_id, status, is_closed
FROM public.batches
ORDER BY id
LIMIT 25;

SELECT
  (SELECT COUNT(*) FROM public.courses) AS courses_cnt,
  (SELECT COUNT(*) FROM public.batches) AS batches_cnt,
  (SELECT COUNT(*) FROM public.students) AS students_cnt;