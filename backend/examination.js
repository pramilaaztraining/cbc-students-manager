const { pool } = require('./db');
const { authorizeRoles } = require('./auth');
const { resolveCanonicalSubjectName } = require('./curriculum');

const getTodayServerDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getStudentBatch = async ({ studentId, email }) => {
  if (studentId && /^\d+$/.test(String(studentId).trim())) {
    const res = await pool.query(
      `SELECT batch FROM students WHERE id = $1 LIMIT 1`,
      [Number(String(studentId).trim())]
    );
    if (res.rows.length > 0 && res.rows[0].batch) {
      return String(res.rows[0].batch).trim();
    }
  }
  if (email && String(email).trim() !== '') {
    const res = await pool.query(
      `SELECT batch FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) ORDER BY id DESC LIMIT 1`,
      [String(email).trim()]
    );
    if (res.rows.length > 0 && res.rows[0].batch) {
      return String(res.rows[0].batch).trim();
    }
  }
  return 'ALL';
};

const isSubjectEnabledForBatchAndDate = async (batch, subject, dateStr) => {
  const normalizedBatch = (batch || 'ALL').trim();
  const canonicalSubject = await resolveCanonicalSubjectName(subject);

  const res = await pool.query(
    `SELECT is_enabled
     FROM exam_schedules
     WHERE (
       LOWER(TRIM(subject)) = LOWER(TRIM($1))
       OR LOWER(TRIM(subject)) = LOWER(TRIM($2))
     )
       AND exam_date = $3
       AND (
         LOWER(TRIM(batch)) = LOWER(TRIM($4))
         OR LOWER(TRIM(batch)) = 'all'
       )
     ORDER BY CASE WHEN LOWER(TRIM(batch)) = LOWER(TRIM($4)) THEN 0 ELSE 1 END
     LIMIT 1`,
    [subject, canonicalSubject, dateStr, normalizedBatch]
  );
  return res.rows.length > 0 && res.rows[0].is_enabled === true;
};

const handleExaminationRoutes = async (req, res, url, parseBody) => {
  // 1. Get exam schedules for date/batch
  if (url.pathname === '/api/exams/schedule' && req.method === 'GET') {
    const targetDate = url.searchParams.get('date') || getTodayServerDate();
    const batchParam = url.searchParams.get('batch');

    let queryText = `
      SELECT id, batch, subject, exam_date, is_enabled, enabled_by, updated_at
      FROM exam_schedules
      WHERE exam_date = $1
    `;
    const params = [targetDate];

    if (batchParam && batchParam.trim() !== '') {
      params.push(batchParam.trim());
      queryText += ` AND (LOWER(TRIM(batch)) = LOWER(TRIM($2)) OR LOWER(TRIM(batch)) = 'all')`;
    }

    queryText += ` ORDER BY subject ASC`;
    const result = await pool.query(queryText, params);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({ date: targetDate, batch: batchParam || null, schedules: result.rows })
    );
    return true;
  }

  // 2. Toggle exam schedule enable/disable (Admin & Faculty)
  if (url.pathname === '/api/exams/schedule/toggle' && req.method === 'POST') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const { batch, subject, examDate, isEnabled, enabledBy } = await parseBody(req);
    const targetDate = examDate || getTodayServerDate();
    const targetBatch = (batch || 'ALL').trim();

    if (!subject || typeof isEnabled !== 'boolean') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Subject and boolean isEnabled are required' }));
      return true;
    }

    const canonicalSubject = await resolveCanonicalSubjectName(subject);

    const upsertRes = await pool.query(
      `INSERT INTO exam_schedules (batch, subject, exam_date, is_enabled, enabled_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (LOWER(TRIM(batch)), LOWER(TRIM(subject)), exam_date)
       DO UPDATE SET
         is_enabled = EXCLUDED.is_enabled,
         enabled_by = EXCLUDED.enabled_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING id, batch, subject, exam_date, is_enabled, enabled_by, updated_at`,
      [targetBatch, canonicalSubject, targetDate, isEnabled, enabledBy || authorized.email]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, schedule: upsertRes.rows[0] }));
    return true;
  }

  // 3. Get randomized exam questions for batch-enabled subject
  if (url.pathname === '/api/exams/questions' && req.method === 'GET') {
    const subject = url.searchParams.get('subject');
    if (!subject || subject.trim() === '') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Subject query parameter is required' }));
      return true;
    }

    const canonicalSubject = await resolveCanonicalSubjectName(subject);
    const todayDate = getTodayServerDate();
    const studentIdParam = url.searchParams.get('studentId');
    const emailParam = url.searchParams.get('email');
    const batchParam = url.searchParams.get('batch');
    const resolvedBatch =
      batchParam && batchParam.trim() !== ''
        ? batchParam.trim()
        : await getStudentBatch({ studentId: studentIdParam, email: emailParam });

    const enabledToday = await isSubjectEnabledForBatchAndDate(
      resolvedBatch,
      canonicalSubject,
      todayDate
    );
    if (!enabledToday) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `"${canonicalSubject}" has not been enabled for batch "${resolvedBatch}" today (${todayDate}).`,
          notEnabledToday: true,
        })
      );
      return true;
    }

    const result = await pool.query(
      `SELECT id, subject, question_text, option_a, option_b, option_c, option_d, marks
       FROM exam_questions
       WHERE (LOWER(TRIM(subject)) = LOWER(TRIM($1)) OR LOWER(TRIM(subject)) = LOWER(TRIM($2)))
         AND is_active = TRUE`,
      [subject.trim(), canonicalSubject]
    );

    const questions = [...result.rows];
    for (let i = questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [questions[i], questions[j]] = [questions[j], questions[i]];
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ questions, serverDate: todayDate, batch: resolvedBatch }));
    return true;
  }

  // 4. Submit exam answers & auto-grade
  if (url.pathname === '/api/exams/submit' && req.method === 'POST') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const { studentName, studentId, email, subject, answers } = await parseBody(req);

    if (!subject || !answers) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Subject and answers are required' }));
      return true;
    }

    const canonicalSubject = await resolveCanonicalSubjectName(subject);

    let verifiedStudentId = studentId ? String(studentId).trim() : '';
    let verifiedStudentName = studentName ? String(studentName).trim() : '';

    if (verifiedStudentId && /^\d+$/.test(verifiedStudentId)) {
      const stuRes = await pool.query(
        `SELECT id, title_prefix, first_name, last_name
         FROM students WHERE id = $1 LIMIT 1`,
        [Number(verifiedStudentId)]
      );
      if (stuRes.rows.length > 0) {
        const s = stuRes.rows[0];
        verifiedStudentId = String(s.id);
        verifiedStudentName = [s.title_prefix, s.first_name, s.last_name]
          .filter(Boolean)
          .join(' ')
          .trim();
      }
    } else if (email && email.trim() !== '') {
      const stuRes = await pool.query(
        `SELECT id, title_prefix, first_name, last_name
         FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) LIMIT 1`,
        [email]
      );
      if (stuRes.rows.length > 0) {
        const s = stuRes.rows[0];
        verifiedStudentId = String(s.id);
        verifiedStudentName = [s.title_prefix, s.first_name, s.last_name]
          .filter(Boolean)
          .join(' ')
          .trim();
      }
    }

    if (!verifiedStudentName || !verifiedStudentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'Logged-in student record not found in database. Please create your student profile first.',
        })
      );
      return true;
    }

    const lockedExamDate = getTodayServerDate();
    const studentBatch = await getStudentBatch({ studentId: verifiedStudentId, email });
    const enabledToday = await isSubjectEnabledForBatchAndDate(
      studentBatch,
      canonicalSubject,
      lockedExamDate
    );

    if (!enabledToday) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `"${canonicalSubject}" is not enabled for your batch (${studentBatch}) today (${lockedExamDate}).`,
          notEnabledToday: true,
        })
      );
      return true;
    }

    const existingAttempt = await pool.query(
      `SELECT id, score, total_marks, exam_date
       FROM exam_submissions
       WHERE TRIM(student_id) = $1
         AND (LOWER(TRIM(subject)) = LOWER(TRIM($2)) OR LOWER(TRIM(subject)) = LOWER(TRIM($3)))
       LIMIT 1`,
      [verifiedStudentId, subject.trim(), canonicalSubject]
    );

    if (existingAttempt.rows.length > 0) {
      const prev = existingAttempt.rows[0];
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `You have already completed "${canonicalSubject}" (Score: ${prev.score}/${prev.total_marks}).`,
          alreadyAttempted: true,
          existingSubmission: prev,
        })
      );
      return true;
    }

    const keyResult = await pool.query(
      `SELECT id, correct_option, marks
       FROM exam_questions
       WHERE (LOWER(TRIM(subject)) = LOWER(TRIM($1)) OR LOWER(TRIM(subject)) = LOWER(TRIM($2)))
         AND is_active = TRUE`,
      [subject.trim(), canonicalSubject]
    );

    const unansweredIds = keyResult.rows
      .filter((q) => {
        const chosen = (answers[q.id] || '').toString().trim().toUpperCase();
        return !['A', 'B', 'C', 'D'].includes(chosen);
      })
      .map((q) => q.id);

    if (unansweredIds.length > 0) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `All ${keyResult.rows.length} questions must be answered before submitting (${unansweredIds.length} unanswered).`,
        })
      );
      return true;
    }

    let score = 0;
    let totalMarks = 0;

    keyResult.rows.forEach((q) => {
      const qMarks = Number(q.marks) || 1;
      totalMarks += qMarks;
      const chosen = (answers[q.id] || '').toString().trim().toUpperCase();
      if (chosen && chosen === q.correct_option.trim().toUpperCase()) {
        score += qMarks;
      }
    });

    const insertResult = await pool.query(
      `INSERT INTO exam_submissions
        (student_name, student_id, subject, exam_date, score, total_marks, answers_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, student_name, student_id, subject, exam_date, score, total_marks, submitted_at`,
      [
        verifiedStudentName,
        verifiedStudentId,
        canonicalSubject,
        lockedExamDate,
        score,
        totalMarks,
        JSON.stringify(answers),
      ]
    );

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Exam submitted and score saved successfully',
        submission: insertResult.rows[0],
        score,
        totalMarks,
      })
    );
    return true;
  }

  // 5. Retrieve exam score submissions
  if (url.pathname === '/api/exams/submissions' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const subject = url.searchParams.get('subject');
    let studentId = url.searchParams.get('studentId');

    if (authorized.role === 'student' && authorized.email) {
      const stuRes = await pool.query(
        `SELECT id FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) LIMIT 1`,
        [authorized.email]
      );
      if (stuRes.rows.length > 0) {
        studentId = String(stuRes.rows[0].id);
      }
    }

    const conditions = [];
    const params = [];

    if (subject && subject.trim() !== '') {
      const canonicalSubject = await resolveCanonicalSubjectName(subject);
      params.push(subject.trim());
      params.push(canonicalSubject);
      conditions.push(
        `(LOWER(TRIM(subject)) = LOWER($${params.length - 1}) OR LOWER(TRIM(subject)) = LOWER($${params.length}))`
      );
    }
    if (studentId && studentId.trim() !== '') {
      params.push(studentId.trim());
      conditions.push(`TRIM(student_id) = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT id, student_name, student_id, subject, exam_date, score, total_marks, submitted_at
       FROM exam_submissions
       ${whereClause}
       ORDER BY submitted_at DESC`,
      params
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows));
    return true;
  }

  return false;
};

module.exports = {
  handleExaminationRoutes,
};