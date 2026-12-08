{/*

This PostgreSQL query builds a single consolidated report with one row per student by combining data from five different areas of your student management database (students/app_users, evaluations & devotions, exams & submissions, accommodation/stays, and semester fees & installments) into one flat result set.

Instead of multiplying rows when joining multiple child tables (like multiple exams and multiple fee installments for the same student), it uses Common Table Expressions (WITH ... AS (...)) to summarize and bundle each student's child records into JSONB arrays first, then LEFT JOINs everything back to the student by student_id.

1. Step-by-Step CTE Breakdown
tab1_student (Core Student Profile + User Role)

Reads from public.students (s) and LEFT JOINs public.app_users (u) using either u.id = s.created_by_user_id or a case-insensitive trimmed email match (LOWER(TRIM(...))).

Builds full_name via TRIM(CONCAT_WS(' ', s.title_prefix, s.first_name, s.last_name)) so extra spaces are avoided when a prefix or middle/last name is missing.

Pulls key profile fields (batch, course, email, phone) along with linked account metadata (user_id, role_id, user_role).

tab2_evaluations (Evaluations & Devotions)

Starts from public.students and LEFT JOINs public.student_evaluations (se) and public.student_devotions (sd) on student_id.

Counts distinct evaluation records (COUNT(DISTINCT se.id)) and aggregates matching evaluation and devotion rows into JSONB arrays (JSONB_AGG(DISTINCT TO_JSONB(...)) FILTER (WHERE ... IS NOT NULL)), defaulting to '[]'::jsonb when none exist.

tab3_exams (Examination Scores & Submissions)

Starts from public.students and LEFT JOINs public.examination_scores (es) and public.exam_submissions (sub).

Matches examination_scores on student_id or case-insensitive student_email.

Safely joins exam_submissions by casting sub.student_id::text = s.id::text (preventing character varying = integer errors) or matching non-null trimmed emails, then counts distinct submissions (completed_exams) and bundles both sets of records as JSONB arrays.

tab4_accommodation (Campus Stays / Accommodation)

Groups public.student_stays (st) by student_id, counting stay records (accommodation_records) and ordering bundled JSONB stay objects by st.id DESC.

tab6_fees (Semester Fees & Installments)

Starts from public.students and LEFT JOINs public.student_semester_fees (ssf) and public.student_fee_installments (sfi) on student_id.

Aggregates total_course_fee, total_paid, and balance_due (from pending_fee), counts distinct installments (installments_count), and collects installment rows into installments_data as a JSONB array.

2. Final SELECT & Join Logic
One row per student: All five CTEs are combined using LEFT JOIN ... ON ...student_id = t1.student_id anchored on tab1_student, so students with zero evaluations, exams, stays, or fee records still appear in the output with 0 counts or '[]'::jsonb arrays.

Sorted output: ORDER BY t1.student_id keeps the final report ordered by student ID.

3. Practical Caveats & Edge Cases to Watch
SUM(DISTINCT ...) in tab6_fees: Using SUM(DISTINCT ssf.total_fee) avoids multiplying semester fees across multiple installment rows, but if two different semesters for the same student happen to have the exact same numeric total_fee (for instance, 4750 for Semester 1 and 4750 for Semester 2), DISTINCT will collapse them into one value. Pre-aggregating student_semester_fees and student_fee_installments in separate subqueries before joining avoids that collision.

Duplicate joins in tab2_evaluations and tab3_exams: Joining two sibling child tables (se and sd, or es and sub) before aggregating can create Cartesian row pairs within a student; COUNT(DISTINCT ...) and JSONB_AGG(DISTINCT ...) protect the counts and JSON arrays, though aggregating each child table separately is cleaner and faster on larger datasets.

JSONB array ordering: When using JSONB_AGG(DISTINCT TO_JSONB(...)), PostgreSQL does not guarantee deterministic element order inside the JSON array the way an explicit ORDER BY inside JSONB_AGG does.

*/}


WITH
-- Tab 1: Student Details + Linked User Role
tab1_student AS (
    SELECT
        s.id AS student_id,
        s.batch,
        TRIM(CONCAT_WS(' ', s.title_prefix, s.first_name, s.last_name)) AS full_name,
        s.course,
        s.email,
        s.phone,
        u.id AS user_id,
        u.role_id,
        u.role AS user_role
    FROM public.students s
    LEFT JOIN public.app_users u
        ON u.id = s.created_by_user_id
        OR LOWER(TRIM(u.email)) = LOWER(TRIM(s.email))
),

-- Tab 2: Academic Evaluations + Devotions
tab2_evaluations AS (
    SELECT
        s.id AS student_id,
        COUNT(DISTINCT se.id) AS evaluation_count,
        COALESCE(
            JSONB_AGG(DISTINCT TO_JSONB(se.*)) FILTER (WHERE se.id IS NOT NULL),
            '[]'::jsonb
        ) AS evaluations_data,
        COALESCE(
            JSONB_AGG(DISTINCT TO_JSONB(sd.*)) FILTER (WHERE sd.id IS NOT NULL),
            '[]'::jsonb
        ) AS devotions_data
    FROM public.students s
    LEFT JOIN public.student_evaluations se ON se.student_id = s.id
    LEFT JOIN public.student_devotions sd   ON sd.student_id = s.id
    GROUP BY s.id
),

-- Tab 3: Examination Scores + Submissions (safe text/email join)
tab3_exams AS (
    SELECT
        s.id AS student_id,
        COUNT(DISTINCT sub.id) AS completed_exams,
        COALESCE(
            JSONB_AGG(DISTINCT TO_JSONB(es.*)) FILTER (WHERE es.id IS NOT NULL),
            '[]'::jsonb
        ) AS examination_scores_data,
        COALESCE(
            JSONB_AGG(DISTINCT TO_JSONB(sub.*)) FILTER (WHERE sub.id IS NOT NULL),
            '[]'::jsonb
        ) AS exam_submissions_data
    FROM public.students s
    LEFT JOIN public.examination_scores es
        ON es.student_id = s.id
        OR LOWER(TRIM(es.student_email)) = LOWER(TRIM(s.email))
    LEFT JOIN public.exam_submissions sub
        ON TRIM(sub.student_id::text) = s.id::text
        OR (
            sub.email IS NOT NULL
            AND s.email IS NOT NULL
            AND LOWER(TRIM(sub.email)) = LOWER(TRIM(s.email))
        )
    GROUP BY s.id
),

-- Tab 4: Campus Accommodation (student_stays)
tab4_accommodation AS (
    SELECT
        student_id,
        COUNT(*) AS accommodation_records,
        JSONB_AGG(TO_JSONB(st.*) ORDER BY st.id DESC) AS accommodation_data
    FROM public.student_stays st
    GROUP BY student_id
),

-- Tab 6: Fee Payments (student_semester_fees + student_fee_installments)
tab6_fees AS (
    SELECT
        s.id AS student_id,
        COALESCE(SUM(DISTINCT ssf.total_fee), 0) AS total_course_fee,
        COALESCE(SUM(DISTINCT ssf.amount_paid), 0) AS total_paid,
        COALESCE(SUM(DISTINCT ssf.pending_fee), 0) AS balance_due,
        COUNT(DISTINCT sfi.id) AS installments_count,
        COALESCE(
            JSONB_AGG(DISTINCT TO_JSONB(sfi.*)) FILTER (WHERE sfi.id IS NOT NULL),
            '[]'::jsonb
        ) AS installments_data
    FROM public.students s
    LEFT JOIN public.student_semester_fees ssf    ON ssf.student_id = s.id
    LEFT JOIN public.student_fee_installments sfi ON sfi.student_id = s.id
    GROUP BY s.id
)

-- Final Combined One-Shot Report
SELECT
    t1.student_id,
    t1.batch,
    t1.full_name,
    t1.course,
    t1.email,
    t1.phone,
    t1.user_role,

    -- Tab 2 Summary + Details
    t2.evaluation_count  AS tab2_evaluations_count,
    t2.evaluations_data  AS tab2_evaluations,
    t2.devotions_data    AS tab2_devotions,

    -- Tab 3 Summary + Details
    t3.completed_exams         AS tab3_completed_exams,
    t3.examination_scores_data AS tab3_exam_scores,
    t3.exam_submissions_data   AS tab3_exam_submissions,

    -- Tab 4 Summary + Details
    COALESCE(t4.accommodation_records, 0)         AS tab4_accommodation_count,
    COALESCE(t4.accommodation_data, '[]'::jsonb) AS tab4_accommodation,

    -- Tab 6 Summary + Details
    t6.total_course_fee   AS tab6_total_fee,
    t6.total_paid         AS tab6_total_paid,
    t6.balance_due        AS tab6_balance_due,
    t6.installments_count AS tab6_installments_count,
    t6.installments_data  AS tab6_installments
FROM tab1_student t1
LEFT JOIN tab2_evaluations t2   ON t2.student_id = t1.student_id
LEFT JOIN tab3_exams t3         ON t3.student_id = t1.student_id
LEFT JOIN tab4_accommodation t4 ON t4.student_id = t1.student_id
LEFT JOIN tab6_fees t6          ON t6.student_id = t1.student_id
ORDER BY t1.student_id;
