/**
 * ============================================================================
 * @file backend/examination.js
 * @description Native Node HTTP route handler for Examiner Batch Schedules
 * (7:00 AM – 6:00 AM IST active window), Question Bank CRUD (with Correct
 * Answer keys), Student Exam Submissions enforcing
 * `public.admission_statuses.can_take_exam = TRUE` (`EXAM_ELIGIBLE`),
 * mandatory full-question completion check & per-question DB verification,
 * automatic Academic Evaluation "Exam Written" synchronization, and Test Reset.
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const START_MINUTE = 7 * 60; // 07:00 AM IST (420 minutes from midnight)
const END_MINUTE = 6 * 60;   // 06:00 AM IST (360 minutes from midnight)

/**
 * Checks whether the current IST timestamp falls inside the allowed overnight
 * exam enabling window: 7:00 AM through 6:00 AM next morning.
 * Locked only between 6:00 AM and 6:59 AM IST.
 *
 * @param {Date} [now=new Date()]
 * @returns {{ isOpen: boolean, hour: number, minute: number }}
 */
const getIstExamWindowStatus = (now = new Date()) => {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const totalMinutes = hour * 60 + minute;

  const isOpen = totalMinutes >= START_MINUTE || totalMinutes < END_MINUTE;
  return { isOpen, hour, minute };
};

const sendJson = (res, statusCode, payload) => {
  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify(payload));
};

const normalizeCourseToTrackKey = (courseName) => {
  const compact = String(courseName || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!compact) return null;
  if (compact === 'BTC') return 'btc';
  if (['D.TH', 'DTH', 'B.TH', 'BTH', 'D.TH&B.TH', 'D.TH/B.TH'].includes(compact)) return 'dth_bth';
  if (['M.MIN', 'M.DIV', 'M.MIN/M.DIV', 'M.DIV&M.TH', 'M.DIV/M.TH', 'M.TH', 'MTH'].includes(compact)) {
    return 'mdiv_mth';
  }
  return null;
};

/**
 * Syncs `students.evaluations` so that `exam: true` (or `false` on reset)
 * is persisted in PostgreSQL for the matching `course_subjects` row.
 */
const syncStudentExamWrittenEvaluation = async ({ studentId, email, subjectName, isWritten }) => {
  if (!subjectName) return;

  let studentRow = null;
  if (studentId !== undefined && studentId !== null && String(studentId).trim() !== '') {
    const sRes = await pool.query(
      `SELECT id, course, evaluations FROM public.students WHERE id = $1::int LIMIT 1`,
      [Number(studentId)]
    );
    studentRow = sRes.rows[0] || null;
  } else if (email && String(email).trim() !== '') {
    const sRes = await pool.query(
      `SELECT id, course, evaluations
       FROM public.students
       WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
       ORDER BY id DESC LIMIT 1`,
      [String(email).trim()]
    );
    studentRow = sRes.rows[0] || null;
  }

  if (!studentRow) return;

  const trackKey = normalizeCourseToTrackKey(studentRow.course);
  const cleanSubject = String(subjectName).trim().toLowerCase();

  const subRes = await pool.query(
    `SELECT id, subject_key, subject_name, track_key
     FROM public.course_subjects
     WHERE (
       LOWER(TRIM(subject_name)) = $1
       OR LOWER(TRIM(subject_key)) = $1
       OR EXISTS (
         SELECT 1 FROM unnest(COALESCE(aliases, ARRAY[]::text[])) AS al
         WHERE LOWER(TRIM(al)) = $1
       )
     )
     ORDER BY CASE WHEN track_key = $2 THEN 0 ELSE 1 END, id ASC
     LIMIT 1`,
    [cleanSubject, trackKey || '']
  );

  if (subRes.rows.length === 0) return;
  const matchedSub = subRes.rows[0];

  let evalList = [];
  if (Array.isArray(studentRow.evaluations)) {
    evalList = [...studentRow.evaluations];
  } else if (typeof studentRow.evaluations === 'string' && studentRow.evaluations.trim()) {
    try {
      evalList = JSON.parse(studentRow.evaluations);
    } catch {
      evalList = [];
    }
  }

  const existingIdx = evalList.findIndex(
    (item) =>
      Number(item?.subject_id) === Number(matchedSub.id) ||
      String(item?.subject_key || '').trim().toLowerCase() ===
        String(matchedSub.subject_key || '').trim().toLowerCase()
  );

  if (existingIdx >= 0) {
    evalList[existingIdx] = {
      ...evalList[existingIdx],
      subject_id: Number(matchedSub.id),
      subject_key: matchedSub.subject_key,
      subject_label: matchedSub.subject_name,
      exam: Boolean(isWritten),
    };
  } else if (isWritten) {
    evalList.push({
      subject_id: Number(matchedSub.id),
      subject_key: matchedSub.subject_key,
      subject_label: matchedSub.subject_name,
      exam: true,
      notes: false,
      classes: false,
      permissions: '0',
      video_file_name: '',
    });
  }

  await pool.query(
    `UPDATE public.students SET evaluations = $1::jsonb WHERE id = $2`,
    [JSON.stringify(evalList), studentRow.id]
  );
};

let examTablesReady = false;
const ensureExamTables = async () => {
  if (examTablesReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_questions (
      id SERIAL PRIMARY KEY,
      subject VARCHAR(150) NOT NULL,
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT,
      option_d TEXT,
      correct_option VARCHAR(5) NOT NULL,
      marks INTEGER NOT NULL DEFAULT 1,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    ALTER TABLE exam_questions
      ADD COLUMN IF NOT EXISTS option_c TEXT,
      ADD COLUMN IF NOT EXISTS option_d TEXT,
      ADD COLUMN IF NOT EXISTS correct_option VARCHAR(5) DEFAULT 'A',
      ADD COLUMN IF NOT EXISTS marks INTEGER NOT NULL DEFAULT 1,
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_schedules (
      id SERIAL PRIMARY KEY,
      subject VARCHAR(150) NOT NULL,
      subject_key VARCHAR(150),
      course VARCHAR(100),
      batch VARCHAR(50) NOT NULL DEFAULT 'ALL',
      exam_date DATE NOT NULL,
      is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      updated_by VARCHAR(150),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (subject, batch, exam_date)
    );
  `);

  await pool.query(`
    ALTER TABLE exam_schedules
      ADD COLUMN IF NOT EXISTS subject_key VARCHAR(150),
      ADD COLUMN IF NOT EXISTS course VARCHAR(100),
      ADD COLUMN IF NOT EXISTS updated_by VARCHAR(150),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  `);

  await pool.query(`
    DELETE FROM exam_schedules a
    USING exam_schedules b
    WHERE a.id < b.id
      AND UPPER(TRIM(a.batch)) = UPPER(TRIM(b.batch))
      AND UPPER(TRIM(a.subject)) = UPPER(TRIM(b.subject))
      AND a.exam_date::date = b.exam_date::date;
  `);

  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uq_exam_schedule_batch_subject_date'
      ) AND NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'exam_schedules_subject_batch_exam_date_key'
      ) THEN
        ALTER TABLE exam_schedules
          ADD CONSTRAINT uq_exam_schedule_batch_subject_date
          UNIQUE (batch, subject, exam_date);
      END IF;
    EXCEPTION WHEN duplicate_table OR others THEN
      NULL;
    END $$;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_submissions (
      id SERIAL PRIMARY KEY,
      student_id INTEGER,
      student_name VARCHAR(200),
      email VARCHAR(255),
      course VARCHAR(100),
      batch VARCHAR(50),
      subject VARCHAR(150) NOT NULL,
      exam_date DATE NOT NULL DEFAULT CURRENT_DATE,
      score NUMERIC(6, 2) NOT NULL DEFAULT 0,
      total_marks NUMERIC(6, 2) NOT NULL DEFAULT 0,
      answers_breakdown JSONB,
      submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    ALTER TABLE exam_submissions
      ADD COLUMN IF NOT EXISTS student_id INTEGER,
      ADD COLUMN IF NOT EXISTS student_name VARCHAR(200),
      ADD COLUMN IF NOT EXISTS email VARCHAR(255),
      ADD COLUMN IF NOT EXISTS course VARCHAR(100),
      ADD COLUMN IF NOT EXISTS batch VARCHAR(50),
      ADD COLUMN IF NOT EXISTS exam_date DATE NOT NULL DEFAULT CURRENT_DATE,
      ADD COLUMN IF NOT EXISTS total_marks NUMERIC(6, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS answers_breakdown JSONB,
      ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  `);

  await pool.query(`
    ALTER TABLE exam_submissions
      ALTER COLUMN student_id DROP NOT NULL,
      ALTER COLUMN exam_date SET DEFAULT CURRENT_DATE;
  `);

  examTablesReady = true;
};

const upsertExamScheduleRow = async ({
  subject,
  subjectKey,
  course,
  batch,
  examDate,
  isEnabled,
  updatedBy,
}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const updateRes = await client.query(
      `UPDATE exam_schedules
       SET is_enabled = $1,
           batch = $2,
           subject = $3,
           subject_key = COALESCE(NULLIF($4, ''), subject_key),
           course = COALESCE(NULLIF($5, ''), course),
           updated_by = $6,
           updated_at = NOW()
       WHERE UPPER(TRIM(batch)) = UPPER(TRIM($2))
         AND UPPER(TRIM(subject)) = UPPER(TRIM($3))
         AND exam_date::date = $7::date
       RETURNING id, subject, subject_key, course, batch,
                 TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                 is_enabled`,
      [isEnabled, batch, subject, subjectKey || '', course || '', updatedBy, examDate]
    );

    if (updateRes.rows.length > 0) {
      await client.query('COMMIT');
      return updateRes.rows[0];
    }

    await client.query('SAVEPOINT insert_schedule_sp');
    try {
      const insertRes = await client.query(
        `INSERT INTO exam_schedules (
          subject, subject_key, course, batch, exam_date, is_enabled, updated_by, updated_at
        )
        VALUES ($1, $2, $3, $4, $5::date, $6, $7, NOW())
        RETURNING id, subject, subject_key, course, batch,
                  TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                  is_enabled`,
        [subject, subjectKey, course, batch, examDate, isEnabled, updatedBy]
      );
      await client.query('RELEASE SAVEPOINT insert_schedule_sp');
      await client.query('COMMIT');
      return insertRes.rows[0];
    } catch (insertErr) {
      await client.query('ROLLBACK TO SAVEPOINT insert_schedule_sp');
      if (insertErr && insertErr.code === '23505') {
        const retryUpdate = await client.query(
          `UPDATE exam_schedules
           SET is_enabled = $1,
               batch = $2,
               subject = $3,
               subject_key = COALESCE(NULLIF($4, ''), subject_key),
               course = COALESCE(NULLIF($5, ''), course),
               updated_by = $6,
               updated_at = NOW()
           WHERE UPPER(TRIM(batch)) = UPPER(TRIM($2))
             AND UPPER(TRIM(subject)) = UPPER(TRIM($3))
             AND exam_date::date = $7::date
           RETURNING id, subject, subject_key, course, batch,
                     TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                     is_enabled`,
          [isEnabled, batch, subject, subjectKey || '', course || '', updatedBy, examDate]
        );
        await client.query('COMMIT');
        return retryUpdate.rows[0];
      }
      throw insertErr;
    }
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const handleExaminationRoutes = async (req, res, url, parseBody) => {
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/exams')) {
    return false;
  }

  try {
    await ensureExamTables();

    // 1. GET /api/exams/questions (Strip correct_option for non-staff roles)
    if (pathname === '/api/exams/questions' && req.method === 'GET') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
      if (!authorized) return true;

      const isStaff = ['admin', 'faculty'].includes(authorized.role);
      const subject = url.searchParams.get('subject');
      const includeInactive = isStaff && url.searchParams.get('includeInactive') === 'true';

      if (!subject) {
        sendJson(res, 400, { error: 'Subject parameter is required.' });
        return true;
      }

      const cleanSubject = String(subject).trim().toUpperCase();
      const activeFilter = includeInactive ? '' : 'AND is_active = TRUE';
      const columns = isStaff
        ? 'id, subject, question_text, option_a, option_b, option_c, option_d, correct_option, marks, is_active'
        : 'id, subject, question_text, option_a, option_b, option_c, option_d, marks, is_active';

      const result = await pool.query(
        `SELECT ${columns}
         FROM exam_questions
         WHERE UPPER(TRIM(subject)) = $1 ${activeFilter}
         ORDER BY id ASC`,
        [cleanSubject]
      );

      sendJson(res, 200, { success: true, questions: result.rows });
      return true;
    }

    // 2. POST /api/exams/questions (Admin/Faculty only)
    if (pathname === '/api/exams/questions' && req.method === 'POST') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty');
      if (!authorized) return true;

      const body = await parseBody(req);
      const {
        subject,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_option,
        marks = 1,
      } = body;

      if (!subject || !question_text || !option_a || !option_b || !correct_option) {
        sendJson(res, 400, {
          error: 'Subject, Question Text, Option A, Option B, and Correct Answer are required.',
        });
        return true;
      }

      const cleanCorrect = String(correct_option).trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(cleanCorrect)) {
        sendJson(res, 400, { error: 'Correct answer must be A, B, C, or D.' });
        return true;
      }

      const result = await pool.query(
        `INSERT INTO exam_questions (
          subject, question_text, option_a, option_b, option_c, option_d, correct_option, marks, is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
        RETURNING *`,
        [
          String(subject).trim().toUpperCase(),
          String(question_text).trim(),
          String(option_a).trim(),
          String(option_b).trim(),
          option_c ? String(option_c).trim() : null,
          option_d ? String(option_d).trim() : null,
          cleanCorrect,
          Number(marks) || 1,
        ]
      );

      sendJson(res, 201, { success: true, question: result.rows[0] });
      return true;
    }

    // 3. PUT /api/exams/questions/:id (Admin/Faculty only)
    const questionIdMatch = pathname.match(/^\/api\/exams\/questions\/(\d+)$/);
    if (questionIdMatch && req.method === 'PUT') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty');
      if (!authorized) return true;

      const id = Number(questionIdMatch[1]);
      const body = await parseBody(req);
      const {
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_option,
        marks = 1,
        is_active = true,
      } = body;

      const cleanCorrect = String(correct_option || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(cleanCorrect)) {
        sendJson(res, 400, { error: 'Correct answer must be A, B, C, or D.' });
        return true;
      }

      const result = await pool.query(
        `UPDATE exam_questions
         SET question_text = $1,
             option_a = $2,
             option_b = $3,
             option_c = $4,
             option_d = $5,
             correct_option = $6,
             marks = $7,
             is_active = $8
         WHERE id = $9
         RETURNING *`,
        [
          String(question_text).trim(),
          String(option_a).trim(),
          String(option_b).trim(),
          option_c ? String(option_c).trim() : null,
          option_d ? String(option_d).trim() : null,
          cleanCorrect,
          Number(marks) || 1,
          Boolean(is_active),
          id,
        ]
      );

      if (result.rows.length === 0) {
        sendJson(res, 404, { error: 'Question not found.' });
        return true;
      }

      sendJson(res, 200, { success: true, question: result.rows[0] });
      return true;
    }

    // 4. DELETE /api/exams/questions/:id (Admin/Faculty only)
    if (questionIdMatch && req.method === 'DELETE') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty');
      if (!authorized) return true;

      const id = Number(questionIdMatch[1]);
      await pool.query('DELETE FROM exam_questions WHERE id = $1', [id]);
      sendJson(res, 200, { success: true, message: 'Question deleted.' });
      return true;
    }

    // 5. POST /api/exams/submit (Enforces `admission_statuses.can_take_exam = TRUE` for students)
    if (pathname === '/api/exams/submit' && req.method === 'POST') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
      if (!authorized) return true;

      const body = await parseBody(req);
      const { studentName, studentId, email, subject, answers, examDate } = body;
      const cleanSubject = String(subject || '').trim().toUpperCase();
      const cleanEmail = String(
        authorized.role === 'student' && authorized.email ? authorized.email : email || ''
      ).trim();

      if (!cleanSubject || !answers || typeof answers !== 'object' || Array.isArray(answers)) {
        sendJson(res, 400, { error: 'Subject and answers are required.' });
        return true;
      }

      let resolvedStudentId =
        studentId !== undefined && studentId !== null && String(studentId).trim() !== ''
          ? Number(studentId)
          : null;
      let resolvedCourse = String(body.course || '').trim();
      let resolvedBatch = String(body.batch || '').trim();

      if (resolvedStudentId) {
        const stuLookup = await pool.query(
          `SELECT id, course, batch FROM students WHERE id = $1::int LIMIT 1`,
          [resolvedStudentId]
        );
        if (stuLookup.rows.length > 0) {
          resolvedCourse = resolvedCourse || stuLookup.rows[0].course || '';
          resolvedBatch = resolvedBatch || stuLookup.rows[0].batch || '';
        }
      } else if (cleanEmail || authorized.userId) {
        const stuLookup = await pool.query(
          `SELECT id, course, batch
           FROM students
           WHERE ($1 <> '' AND LOWER(TRIM(email)) = LOWER(TRIM($1)))
              OR ($2 > 0 AND created_by_user_id = $2)
           ORDER BY id DESC LIMIT 1`,
          [cleanEmail, Number(authorized.userId) || 0]
        );
        if (stuLookup.rows.length > 0) {
          resolvedStudentId = stuLookup.rows[0].id;
          resolvedCourse = resolvedCourse || stuLookup.rows[0].course || '';
          resolvedBatch = resolvedBatch || stuLookup.rows[0].batch || '';
        }
      }

      if (authorized.role === 'student') {
        if (!resolvedStudentId) {
          sendJson(res, 403, {
            error: 'No student profile linked to your account. Please complete registration first.',
          });
          return true;
        }

        const eligibilityRes = await pool.query(
          `SELECT st.code, st.label_en, st.label_te, COALESCE(st.can_take_exam, FALSE) AS can_take_exam
           FROM students s
           LEFT JOIN public.admission_statuses st ON st.id = s.admission_status_id
           WHERE s.id = $1::int
           LIMIT 1`,
          [resolvedStudentId]
        );

        const elig = eligibilityRes.rows[0];
        if (!elig || !elig.can_take_exam) {
          sendJson(res, 403, {
            error: `Exam access denied. Current status: ${elig?.label_en || 'Pending Admission'} (${elig?.label_te || 'అడ్మిషన్ పెండింగ్'}). Your status must be "Exam Eligible / పరీక్షకు అర్హులు" before taking exams.`,
          });
          return true;
        }
      }

      const qRes = await pool.query(
        `SELECT id, question_text, option_a, option_b, option_c, option_d, correct_option, marks
         FROM exam_questions
         WHERE UPPER(TRIM(subject)) = $1 AND is_active = TRUE
         ORDER BY id ASC`,
        [cleanSubject]
      );

      if (qRes.rows.length === 0) {
        sendJson(res, 404, { error: `No active questions found in DB for ${cleanSubject}.` });
        return true;
      }

      const unansweredNumbers = [];
      const unansweredQuestionIds = [];
      qRes.rows.forEach((q, idx) => {
        const rawChoice = answers[q.id] ?? answers[String(q.id)];
        const normalizedChoice = String(rawChoice || '').trim().toUpperCase();
        if (!['A', 'B', 'C', 'D'].includes(normalizedChoice)) {
          unansweredNumbers.push(idx + 1);
          unansweredQuestionIds.push(q.id);
        }
      });

      if (unansweredNumbers.length > 0) {
        sendJson(res, 400, {
          error: `Please answer all ${qRes.rows.length} questions before submitting. Unanswered (${unansweredNumbers.length}): ${unansweredNumbers
            .map((n) => `Q${n}`)
            .join(', ')}.`,
          unansweredNumbers,
          unansweredQuestionIds,
        });
        return true;
      }

      if (resolvedStudentId || cleanEmail) {
        const existingSub = resolvedStudentId
          ? await pool.query(
              `SELECT id FROM exam_submissions
               WHERE UPPER(TRIM(subject)) = $1 AND student_id = $2::int
               LIMIT 1`,
              [cleanSubject, resolvedStudentId]
            )
          : await pool.query(
              `SELECT id FROM exam_submissions
               WHERE UPPER(TRIM(subject)) = $1 AND LOWER(TRIM(email)) = LOWER(TRIM($2))
               LIMIT 1`,
              [cleanSubject, cleanEmail]
            );

        if (existingSub.rows.length > 0) {
          sendJson(res, 409, {
            error: `You have already submitted ${cleanSubject}. Ask an examiner to reset your test to reattempt.`,
          });
          return true;
        }
      }

      let score = 0;
      let totalMarks = 0;

      const breakdown = qRes.rows.map((q, idx) => {
        const qMarks = Number(q.marks) || 1;
        totalMarks += qMarks;

        const rawChoice = answers[q.id] ?? answers[String(q.id)];
        const selectedOption = String(rawChoice || '').trim().toUpperCase();
        const correctOption = String(q.correct_option || '').trim().toUpperCase();
        const isCorrect = Boolean(
          selectedOption && correctOption && selectedOption === correctOption
        );

        if (isCorrect) {
          score += qMarks;
        }

        const optionMap = {
          A: q.option_a,
          B: q.option_b,
          C: q.option_c,
          D: q.option_d,
        };

        return {
          questionId: q.id,
          questionNumber: idx + 1,
          questionText: q.question_text,
          selectedOption,
          selectedText: optionMap[selectedOption] || '',
          correctOption,
          correctText: optionMap[correctOption] || '',
          isCorrect,
          marks: qMarks,
        };
      });

      const resolvedExamDate =
        examDate && /^\d{4}-\d{2}-\d{2}$/.test(String(examDate).trim())
          ? String(examDate).trim()
          : new Date().toISOString().slice(0, 10);

      const subResult = await pool.query(
        `INSERT INTO exam_submissions (
          student_id, student_name, email, course, batch, subject, exam_date, score, total_marks, answers_breakdown, submitted_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10::jsonb, NOW())
        RETURNING *`,
        [
          resolvedStudentId,
          String(studentName || 'Student').trim(),
          cleanEmail,
          resolvedCourse || null,
          resolvedBatch || null,
          cleanSubject,
          resolvedExamDate,
          score,
          totalMarks,
          JSON.stringify(breakdown),
        ]
      );

      await syncStudentExamWrittenEvaluation({
        studentId: resolvedStudentId,
        email: cleanEmail,
        subjectName: cleanSubject,
        isWritten: true,
      });

      sendJson(res, 200, {
        success: true,
        submission: subResult.rows[0],
        score,
        totalMarks,
        breakdown,
      });
      return true;
    }

    // 6. DELETE /api/exams/submissions/reset (Admin/Faculty only)
    if (pathname === '/api/exams/submissions/reset' && req.method === 'DELETE') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty');
      if (!authorized) return true;

      const subject = url.searchParams.get('subject');
      const studentId = url.searchParams.get('studentId');
      const email = url.searchParams.get('email');
      const cleanSubject = String(subject || '').trim().toUpperCase();

      if (!cleanSubject) {
        sendJson(res, 400, { error: 'Subject parameter is required.' });
        return true;
      }

      let result;
      if (studentId && String(studentId).trim() !== '') {
        result = await pool.query(
          `DELETE FROM exam_submissions
           WHERE UPPER(TRIM(subject)) = $1 AND student_id = $2::int
           RETURNING id`,
          [cleanSubject, Number(studentId)]
        );
      } else if (email && String(email).trim() !== '') {
        result = await pool.query(
          `DELETE FROM exam_submissions
           WHERE UPPER(TRIM(subject)) = $1 AND LOWER(TRIM(email)) = LOWER(TRIM($2))
           RETURNING id`,
          [cleanSubject, String(email).trim()]
        );
      } else {
        result = await pool.query(
          `DELETE FROM exam_submissions
           WHERE UPPER(TRIM(subject)) = $1
           RETURNING id`,
          [cleanSubject]
        );
      }

      if (result.rowCount > 0 && (studentId || email)) {
        await syncStudentExamWrittenEvaluation({
          studentId,
          email,
          subjectName: cleanSubject,
          isWritten: false,
        });
      }

      sendJson(res, 200, {
        success: true,
        deletedCount: result.rowCount,
        message: `Reset ${result.rowCount} submission(s) for ${cleanSubject}.`,
      });
      return true;
    }

    // 7. GET /api/exams/submissions (Students see only their own submissions)
    if (pathname === '/api/exams/submissions' && req.method === 'GET') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
      if (!authorized) return true;

      if (authorized.role === 'student') {
        const result = await pool.query(
          `SELECT id, student_id, student_name, email, course, batch, subject,
                  TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                  score, total_marks, answers_breakdown, submitted_at
           FROM exam_submissions
           WHERE ($1 <> '' AND LOWER(TRIM(email)) = LOWER(TRIM($1)))
              OR student_id IN (
                SELECT id FROM students
                WHERE ($2 > 0 AND created_by_user_id = $2)
                   OR ($1 <> '' AND LOWER(TRIM(email)) = LOWER(TRIM($1)))
              )
           ORDER BY submitted_at DESC`,
          [authorized.email || '', Number(authorized.userId) || 0]
        );
        sendJson(res, 200, result.rows);
        return true;
      }

      const result = await pool.query(
        `SELECT id, student_id, student_name, email, course, batch, subject,
                TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                score, total_marks, answers_breakdown, submitted_at
         FROM exam_submissions
         ORDER BY submitted_at DESC`
      );
      sendJson(res, 200, result.rows);
      return true;
    }

    // 8. GET /api/exams/schedule
    if (
      (pathname === '/api/exams/schedule' || pathname === '/api/exams/schedules') &&
      req.method === 'GET'
    ) {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
      if (!authorized) return true;

      const date = url.searchParams.get('date');
      const batch = url.searchParams.get('batch');

      const conditions = [];
      const params = [];

      if (date) {
        params.push(String(date).slice(0, 10));
        conditions.push(`exam_date::date = $${params.length}::date`);
      }
      if (batch && batch.toUpperCase() !== 'ALL') {
        params.push(String(batch).trim().toUpperCase());
        conditions.push(
          `(UPPER(TRIM(batch)) = $${params.length} OR UPPER(TRIM(batch)) = 'ALL')`
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await pool.query(
        `SELECT id, subject, subject_key, course, batch,
                TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                is_enabled, updated_by, updated_at
         FROM exam_schedules
         ${whereClause}
         ORDER BY id ASC`,
        params
      );

      sendJson(res, 200, { success: true, schedules: result.rows });
      return true;
    }

    // 9. POST / PUT /api/exams/schedule (Admin/Faculty only; 7:00 AM – 6:00 AM IST window)
    if (
      (pathname === '/api/exams/schedule' ||
        pathname === '/api/exams/schedules' ||
        pathname === '/api/exams/schedule/toggle' ||
        pathname === '/api/exams/schedules/toggle') &&
      (req.method === 'POST' || req.method === 'PUT')
    ) {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty');
      if (!authorized) return true;

      const body = await parseBody(req);
      const subject = String(body.subject || body.subject_name || '').trim().toUpperCase();
      const subjectKey = body.subject_key ? String(body.subject_key).trim().toUpperCase() : null;
      const course = body.course ? String(body.course).trim() : null;
      const batch = String(body.batch || 'ALL').trim().toUpperCase();
      const examDate = String(
        body.exam_date || body.date || new Date().toISOString().slice(0, 10)
      ).slice(0, 10);
      const rawEnabled =
        body.is_enabled !== undefined ? body.is_enabled : body.isEnabled;
      const isEnabled = Boolean(rawEnabled);
      const updatedBy = String(
        body.updated_by || body.updatedBy || body.enabledBy || authorized.email || ''
      ).trim();

      if (!subject) {
        sendJson(res, 400, { error: 'Subject is required.' });
        return true;
      }

      const windowStatus = getIstExamWindowStatus();
      if (isEnabled && !windowStatus.isOpen) {
        sendJson(res, 403, {
          error:
            'Schedule Window Closed: Cannot enable exam between 6:00 AM and 7:00 AM IST. Exams can only be enabled between 7:00 AM and 6:00 AM IST.',
        });
        return true;
      }

      const schedule = await upsertExamScheduleRow({
        subject,
        subjectKey,
        course,
        batch,
        examDate,
        isEnabled,
        updatedBy,
      });

      sendJson(res, 200, { success: true, schedule });
      return true;
    }

    return false;
  } catch (err) {
    console.error('Examination route error:', err);
    sendJson(res, 500, { error: err.message || 'Examination API error.' });
    return true;
  }
};

module.exports = { handleExaminationRoutes };