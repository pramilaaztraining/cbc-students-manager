/**
 * ============================================================================
 * @file backend/academicEvaluations.js
 * @description Academic Evaluations & Morning Devotions API routes for CBC
 *              Students Manager. Supports:
 *              - `GET /api/evaluations/:studentId` &
 *                `PUT /api/evaluations/:studentId` (per-student subject
 *                evaluation checklist, permissions, proof files, and exam lock
 *                state synced with `public.students.evaluations` and
 *                `public.exam_submissions`)
 *              - `GET /api/student-devotions/:studentId` &
 *                `PUT /api/student-devotions/:studentId` (morning devotion
 *                duties and 0–20 attendance score in `public.student_devotions`)
 *              - `GET /api/evaluations`, `POST /api/evaluations`,
 *                `PUT /api/evaluations/:id`, and `DELETE /api/evaluations/:id`
 *                for individual evaluation records in
 *                `public.academic_evaluations`
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const MAX_PERMISSIONS = 20;

/**
 * Resolves the database `track_key` for a given course label across the
 * separate tracks: `btc`, `dth`, `bth`, `mdiv_mmin`, and `mth`.
 *
 * @param {string} course
 * @returns {string}
 */
const resolveTrackKeyForCourse = (course) => {
  const normalized = String(course || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  if (normalized === 'BTC') return 'btc';
  if (normalized === 'DTH') return 'dth';
  if (normalized === 'BTH') return 'bth';
  if (
    normalized === 'MMIN' ||
    normalized === 'MDIV' ||
    normalized === 'MMINMDIV' ||
    normalized === 'MDIVMMIN'
  ) {
    return 'mdiv_mmin';
  }
  if (normalized === 'MTH') return 'mth';
  return normalized.toLowerCase();
};

/**
 * Returns `true` ONLY when the course represents BTC.
 *
 * @param {string} course
 * @returns {boolean}
 */
const isBtcCourse = (course) => resolveTrackKeyForCourse(course) === 'btc';

/**
 * Parses a positive integer ID from route or query parameters.
 *
 * @param {*} rawId
 * @returns {number|null}
 */
const parsePositiveInt = (rawId) => {
  if (rawId === null || rawId === undefined) return null;
  const str = String(rawId).trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

/**
 * Normalizes numeric inputs cleanly with a fallback.
 *
 * @param {*} val
 * @param {number} [fallback=0]
 * @returns {number}
 */
const toSafeNumber = (val, fallback = 0) => {
  if (val === null || val === undefined || String(val).trim() === '') {
    return fallback;
  }
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Clamps permission counts to `[0, MAX_PERMISSIONS]`.
 *
 * @param {*} rawVal
 * @returns {string}
 */
const clampPermissions = (rawVal) => {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return '0';
  const parsed = parseInt(String(rawVal), 10);
  if (Number.isNaN(parsed) || parsed < 0) return '0';
  if (parsed > MAX_PERMISSIONS) return String(MAX_PERMISSIONS);
  return String(parsed);
};

/**
 * Safely parses JSONB array fields from PostgreSQL rows.
 *
 * @param {*} raw
 * @returns {Array<object>}
 */
const parseJsonArray = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

/**
 * Normalizes proof file arrays for a subject evaluation entry.
 *
 * @param {object} item
 * @returns {Array<{ name: string, url: string }>}
 */
const normalizeProofFiles = (item) => {
  if (Array.isArray(item?.proof_files) && item.proof_files.length > 0) {
    return item.proof_files
      .filter((f) => f && f.name)
      .map((f) => ({
        name: String(f.name),
        url: typeof f.url === 'string' ? f.url : '',
      }));
  }
  if (item?.video_file_name) {
    return [
      {
        name: String(item.video_file_name),
        url: typeof item.proof_file_url === 'string' ? item.proof_file_url : '',
      },
    ];
  }
  return [];
};

/**
 * Normalizes evaluation entries and locks `exam: true` when the student has a
 * submitted exam record for that subject in `public.exam_submissions`.
 *
 * @param {Array<object>} rawEvaluations
 * @param {number} studentId
 * @param {string} studentEmail
 * @returns {Promise<Array<object>>}
 */
const enrichEvaluationsWithExamSubmissions = async (
  rawEvaluations,
  studentId,
  studentEmail
) => {
  const submittedSubjects = new Set();

  try {
    const subRes = await pool.query(
      `SELECT DISTINCT UPPER(TRIM(COALESCE(subject, ''))) AS subject_upper
       FROM public.exam_submissions
       WHERE student_id = $1::int
          OR ($2 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM($2)))`,
      [studentId, String(studentEmail || '').trim()]
    );
    for (const r of subRes.rows || []) {
      if (r.subject_upper) submittedSubjects.add(r.subject_upper);
    }
  } catch {
    // Allow evaluation load even if `exam_submissions` is not yet created
  }

  return (Array.isArray(rawEvaluations) ? rawEvaluations : []).map((item) => {
    const subKey = String(item?.subject_key || item?.subject_label || '').trim();
    const labelUpper = String(item?.subject_label || '').trim().toUpperCase();
    const keyUpper = subKey.toUpperCase();
    const hasSubmission =
      (labelUpper && submittedSubjects.has(labelUpper)) ||
      (keyUpper && submittedSubjects.has(keyUpper));

    const files = normalizeProofFiles(item);
    const examLocked = Boolean(item?.exam_locked || hasSubmission);

    return {
      ...item,
      subject_id: item?.subject_id ?? null,
      subject_key: subKey,
      subject_label: item?.subject_label || subKey,
      notes: Boolean(item?.notes),
      classes: Boolean(item?.classes),
      exam: Boolean(item?.exam || examLocked),
      exam_locked: examLocked,
      permissions: clampPermissions(item?.permissions),
      proof_files: files,
      video_file_name: files.map((f) => f.name).join(', '),
      proof_file_url: files[0]?.url || '',
    };
  });
};

/**
 * Ensures a student owns or has staff access to `studentId`.
 *
 * @param {object} req
 * @param {object} res
 * @param {number} studentId
 * @param {string[]} allowedRoles
 * @returns {Promise<object|null>} Authorized user payload or `null` if denied.
 */
const authorizeStudentAccess = async (req, res, studentId, allowedRoles) => {
  const authorized = authorizeRoles(req, res, ...allowedRoles);
  if (!authorized) return null;

  if (['admin', 'faculty'].includes(authorized.role)) {
    return authorized;
  }

  const ownRes = await pool.query(
    `SELECT id FROM students
     WHERE id = $1::int
       AND (
         ($2::int > 0 AND created_by_user_id = $2::int)
         OR ($3 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM($3)))
       )
     LIMIT 1`,
    [studentId, Number(authorized.userId) || 0, String(authorized.email || '')]
  );

  if (ownRes.rows.length === 0) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Access denied for this student record.' }));
    return null;
  }

  return authorized;
};

/**
 * Handles `/api/evaluations`, `/api/evaluations/:id`,
 * `/api/evaluations/:studentId`, and `/api/student-devotions/:studentId`.
 *
 * @param {object} req
 * @param {object} res
 * @param {URL} url
 * @param {Function} parseBody
 * @returns {Promise<boolean>}
 */
const handleEvaluationRoutes = async (req, res, url, parseBody) => {
  const pathname = url.pathname;

  // Student Morning Devotion routes: GET & PUT /api/student-devotions/:studentId
  const devotionMatch = pathname.match(/^\/api\/student-devotions\/(\d+)$/);
  if (devotionMatch) {
    const studentId = parsePositiveInt(devotionMatch[1]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID.' }));
      return true;
    }

    if (req.method === 'GET') {
      const authorized = await authorizeStudentAccess(req, res, studentId, [
        'admin',
        'faculty',
        'student',
      ]);
      if (!authorized) return true;

      const stuRes = await pool.query(
        `SELECT id FROM students WHERE id = $1::int LIMIT 1`,
        [studentId]
      );
      if (stuRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Student not found.' }));
        return true;
      }

      const devRes = await pool.query(
        `SELECT student_id, preaching, hosting, singing, attendance_score, updated_at
         FROM public.student_devotions
         WHERE student_id = $1::int
         LIMIT 1`,
        [studentId]
      );

      const row = devRes.rows[0] || {
        student_id: studentId,
        preaching: false,
        hosting: false,
        singing: false,
        attendance_score: 0,
      };

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          student_id: studentId,
          preaching: Boolean(row.preaching),
          hosting: Boolean(row.hosting),
          singing: Boolean(row.singing),
          attendance_score: Number(row.attendance_score ?? 0) || 0,
          updated_at: row.updated_at || null,
        })
      );
      return true;
    }

    if (req.method === 'PUT') {
      const authorized = authorizeRoles(req, res, 'admin', 'faculty');
      if (!authorized) return true;

      const stuRes = await pool.query(
        `SELECT id FROM students WHERE id = $1::int LIMIT 1`,
        [studentId]
      );
      if (stuRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Student not found.' }));
        return true;
      }

      const body = await parseBody(req);
      const preaching = Boolean(body.preaching);
      const hosting = Boolean(body.hosting);
      const singing = Boolean(body.singing);
      const clampedScore = Number(clampPermissions(body.attendance_score)) || 0;

      const savedRes = await pool.query(
        `INSERT INTO public.student_devotions
           (student_id, preaching, hosting, singing, attendance_score, updated_at)
         VALUES ($1::int, $2, $3, $4, $5, NOW())
         ON CONFLICT (student_id) DO UPDATE SET
           preaching = EXCLUDED.preaching,
           hosting = EXCLUDED.hosting,
           singing = EXCLUDED.singing,
           attendance_score = EXCLUDED.attendance_score,
           updated_at = NOW()
         RETURNING student_id, preaching, hosting, singing, attendance_score, updated_at`,
        [studentId, preaching, hosting, singing, clampedScore]
      );

      const row = savedRes.rows[0];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          student_id: studentId,
          preaching: Boolean(row.preaching),
          hosting: Boolean(row.hosting),
          singing: Boolean(row.singing),
          attendance_score: Number(row.attendance_score ?? 0) || 0,
          updated_at: row.updated_at,
        })
      );
      return true;
    }

    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return true;
  }

  if (!pathname.startsWith('/api/evaluations')) {
    return false;
  }

  // Per-student evaluation checklist routes: GET & PUT /api/evaluations/:studentId
  const studentEvalMatch = pathname.match(/^\/api\/evaluations\/(\d+)$/);
  if (studentEvalMatch && req.method === 'GET') {
    const targetId = parsePositiveInt(studentEvalMatch[1]);
    if (!targetId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID.' }));
      return true;
    }

    const authorized = await authorizeStudentAccess(req, res, targetId, [
      'admin',
      'faculty',
      'student',
    ]);
    if (!authorized) return true;

    const stuRes = await pool.query(
      `SELECT id, email, evaluations FROM students WHERE id = $1::int LIMIT 1`,
      [targetId]
    );
    if (stuRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    const stu = stuRes.rows[0];
    const baseList = parseJsonArray(stu.evaluations);
    const enriched = await enrichEvaluationsWithExamSubmissions(
      baseList,
      stu.id,
      stu.email
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations: enriched }));
    return true;
  }

  if (studentEvalMatch && req.method === 'PUT') {
    const targetId = parsePositiveInt(studentEvalMatch[1]);
    if (!targetId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID.' }));
      return true;
    }

    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const stuRes = await pool.query(
      `SELECT id, email, evaluations FROM students WHERE id = $1::int LIMIT 1`,
      [targetId]
    );
    if (stuRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    const body = await parseBody(req);
    const incomingList = Array.isArray(body.evaluations) ? body.evaluations : [];
    const normalizedList = incomingList
      .map((item) => {
        const subKey = String(
          item?.subject_key || item?.subject_label || ''
        ).trim();
        if (!subKey) return null;
        const files = normalizeProofFiles(item);
        return {
          subject_id: item?.subject_id ?? null,
          subject_key: subKey,
          subject_label: item?.subject_label || subKey,
          notes: Boolean(item?.notes),
          classes: Boolean(item?.classes),
          exam: Boolean(item?.exam),
          exam_locked: Boolean(item?.exam_locked),
          permissions: clampPermissions(item?.permissions),
          proof_files: files,
          video_file_name: files.map((f) => f.name).join(', '),
          proof_file_url: files[0]?.url || '',
        };
      })
      .filter(Boolean);

    await pool.query(
      `UPDATE students SET evaluations = $1::jsonb WHERE id = $2::int`,
      [JSON.stringify(normalizedList), targetId]
    );

    const enriched = await enrichEvaluationsWithExamSubmissions(
      normalizedList,
      stuRes.rows[0].id,
      stuRes.rows[0].email
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations: enriched }));
    return true;
  }

  // 1. GET /api/evaluations (filtered list of academic evaluations)
  if (pathname === '/api/evaluations' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const courseParam = String(url.searchParams.get('course') || '').trim();
    const batchParam = String(url.searchParams.get('batch') || '').trim();
    const studentIdParam = parsePositiveInt(url.searchParams.get('student_id'));
    const searchParam = String(url.searchParams.get('search') || '')
      .trim()
      .toLowerCase();

    const conditions = [];
    const params = [];

    if (courseParam && courseParam.toUpperCase() !== 'ALL') {
      const targetTrack = resolveTrackKeyForCourse(courseParam);
      params.push(targetTrack, courseParam.toUpperCase());
      conditions.push(
        `(LOWER(TRIM(COALESCE(e.track_key, ''))) = $${params.length - 1} OR UPPER(TRIM(COALESCE(e.course, ''))) = $${params.length})`
      );
    }

    if (
      batchParam &&
      batchParam.toUpperCase() !== 'ALL' &&
      (!courseParam || isBtcCourse(courseParam))
    ) {
      params.push(batchParam.toUpperCase());
      conditions.push(`UPPER(TRIM(COALESCE(e.batch, ''))) = $${params.length}`);
    }

    if (studentIdParam) {
      params.push(studentIdParam);
      conditions.push(`e.student_id = $${params.length}`);
    } else if (authorized.role === 'student') {
      const ownStudentRes = await pool.query(
        `SELECT id FROM students
         WHERE ($1::int > 0 AND created_by_user_id = $1::int)
            OR ($2 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM($2)))
         ORDER BY id DESC LIMIT 1`,
        [Number(authorized.userId) || 0, String(authorized.email || '')]
      );
      if (ownStudentRes.rows[0]?.id) {
        params.push(Number(ownStudentRes.rows[0].id));
        conditions.push(`e.student_id = $${params.length}`);
      }
    }

    if (searchParam) {
      params.push(`%${searchParam}%`);
      conditions.push(
        `(LOWER(COALESCE(e.student_name, '')) LIKE $${params.length}
          OR LOWER(COALESCE(e.roll_no, '')) LIKE $${params.length}
          OR LOWER(COALESCE(e.subject_name, '')) LIKE $${params.length}
          OR LOWER(COALESCE(e.semester, '')) LIKE $${params.length})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT e.*,
              s.title_prefix, s.first_name, s.last_name, s.roll_no AS student_roll_no,
              s.course AS student_course, s.batch AS student_batch
       FROM public.academic_evaluations e
       LEFT JOIN students s ON s.id = e.student_id
       ${whereClause}
       ORDER BY e.updated_at DESC NULLS LAST, e.id DESC`,
      params
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations: result.rows }));
    return true;
  }

  // 2. POST /api/evaluations (create or upsert evaluation record)
  if (pathname === '/api/evaluations' && req.method === 'POST') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const body = await parseBody(req);
    const studentId = parsePositiveInt(body.student_id ?? body.studentId);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Valid student_id is required.' }));
      return true;
    }

    const studentRes = await pool.query(
      `SELECT id, roll_no, title_prefix, first_name, last_name, course, batch
       FROM students WHERE id = $1 LIMIT 1`,
      [studentId]
    );
    if (studentRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    const stu = studentRes.rows[0];
    const effectiveCourse = String(body.course || stu.course || '').trim();
    if (!effectiveCourse) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Course is required for evaluation.' }));
      return true;
    }

    const trackKey = resolveTrackKeyForCourse(effectiveCourse);
    const effectiveBatch = isBtcCourse(effectiveCourse)
      ? String(body.batch ?? stu.batch ?? '').trim()
      : '';

    const fullName =
      String(body.student_name || '').trim() ||
      [stu.title_prefix, stu.first_name, stu.last_name]
        .filter(Boolean)
        .join(' ')
        .trim();
    const rollNo = String(body.roll_no || stu.roll_no || '').trim();
    const semester = String(
      body.semester || body.year_semester || 'General / All Semesters'
    ).trim();
    const subjectKey = String(body.subject_key || '').trim();
    const subjectCode = String(body.subject_code || '').trim();
    const subjectName = String(body.subject_name || '').trim();
    const marksObtained = toSafeNumber(body.marks_obtained, 0);
    const maxMarks = toSafeNumber(body.max_marks, 100);
    const grade = String(body.grade || '').trim();
    const remarks = String(body.remarks || '').trim();
    const evaluatedBy = String(
      body.evaluated_by || authorized.full_name || authorized.email || 'Faculty'
    ).trim();

    if (!subjectName) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Subject name is required.' }));
      return true;
    }

    const client = await pool.connect();
    let savedRow;
    try {
      await client.query('BEGIN');

      const existingRes = await client.query(
        `SELECT id FROM public.academic_evaluations
         WHERE student_id = $1
           AND LOWER(TRIM(COALESCE(track_key, ''))) = LOWER(TRIM($2))
           AND LOWER(TRIM(COALESCE(semester, ''))) = LOWER(TRIM($3))
           AND LOWER(TRIM(COALESCE(subject_name, ''))) = LOWER(TRIM($4))
         ORDER BY id ASC
         FOR UPDATE`,
        [studentId, trackKey, semester, subjectName]
      );

      if (existingRes.rows.length > 0) {
        const primaryId = existingRes.rows[0].id;
        const updRes = await client.query(
          `UPDATE public.academic_evaluations
           SET roll_no = $1,
               student_name = $2,
               course = $3,
               track_key = $4,
               batch = $5,
               semester = $6,
               subject_key = $7,
               subject_code = $8,
               subject_name = $9,
               marks_obtained = $10,
               max_marks = $11,
               grade = $12,
               remarks = $13,
               evaluated_by = $14,
               updated_at = NOW()
           WHERE id = $15
           RETURNING *`,
          [
            rollNo,
            fullName,
            effectiveCourse,
            trackKey,
            effectiveBatch,
            semester,
            subjectKey,
            subjectCode,
            subjectName,
            marksObtained,
            maxMarks,
            grade,
            remarks,
            evaluatedBy,
            primaryId,
          ]
        );
        savedRow = updRes.rows[0];
      } else {
        const insRes = await client.query(
          `INSERT INTO public.academic_evaluations (
             student_id, roll_no, student_name, course, track_key, batch,
             semester, subject_key, subject_code, subject_name,
             marks_obtained, max_marks, grade, remarks, evaluated_by, created_at, updated_at
           )
           VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9, $10,
             $11, $12, $13, $14, $15, NOW(), NOW()
           )
           RETURNING *`,
          [
            studentId,
            rollNo,
            fullName,
            effectiveCourse,
            trackKey,
            effectiveBatch,
            semester,
            subjectKey,
            subjectCode,
            subjectName,
            marksObtained,
            maxMarks,
            grade,
            remarks,
            evaluatedBy,
          ]
        );
        savedRow = insRes.rows[0];
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluation: savedRow }));
    return true;
  }

  // 3. PUT /api/evaluations/:id (update evaluation record by ID)
  const putMatch = pathname.match(/^\/api\/evaluations\/(\d+)$/);
  if (putMatch && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const evalId = parsePositiveInt(putMatch[1]);
    if (!evalId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid evaluation ID.' }));
      return true;
    }

    const body = await parseBody(req);
    const existingRes = await pool.query(
      `SELECT * FROM public.academic_evaluations WHERE id = $1 LIMIT 1`,
      [evalId]
    );
    if (existingRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Evaluation record not found.' }));
      return true;
    }

    const existing = existingRes.rows[0];
    const effectiveCourse = String(
      body.course ?? existing.course ?? ''
    ).trim();
    const trackKey = resolveTrackKeyForCourse(effectiveCourse);
    const effectiveBatch = isBtcCourse(effectiveCourse)
      ? String(body.batch ?? existing.batch ?? '').trim()
      : '';

    const updRes = await pool.query(
      `UPDATE public.academic_evaluations
       SET course = $1,
           track_key = $2,
           batch = $3,
           semester = $4,
           subject_key = $5,
           subject_code = $6,
           subject_name = $7,
           marks_obtained = $8,
           max_marks = $9,
           grade = $10,
           remarks = $11,
           evaluated_by = $12,
           updated_at = NOW()
       WHERE id = $13
       RETURNING *`,
      [
        effectiveCourse,
        trackKey,
        effectiveBatch,
        String(body.semester ?? existing.semester ?? '').trim(),
        String(body.subject_key ?? existing.subject_key ?? '').trim(),
        String(body.subject_code ?? existing.subject_code ?? '').trim(),
        String(body.subject_name ?? existing.subject_name ?? '').trim(),
        toSafeNumber(body.marks_obtained, existing.marks_obtained),
        toSafeNumber(body.max_marks, existing.max_marks),
        String(body.grade ?? existing.grade ?? '').trim(),
        String(body.remarks ?? existing.remarks ?? '').trim(),
        String(
          body.evaluated_by ??
            existing.evaluated_by ??
            authorized.email ??
            'Faculty'
        ).trim(),
        evalId,
      ]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluation: updRes.rows[0] }));
    return true;
  }

  // 4. DELETE /api/evaluations/:id (delete evaluation record by ID)
  const delMatch = pathname.match(/^\/api\/evaluations\/(\d+)$/);
  if (delMatch && req.method === 'DELETE') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const evalId = parsePositiveInt(delMatch[1]);
    if (!evalId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid evaluation ID.' }));
      return true;
    }

    const delRes = await pool.query(
      `DELETE FROM public.academic_evaluations WHERE id = $1`,
      [evalId]
    );
    if (delRes.rowCount === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Evaluation record not found.' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true }));
    return true;
  }

  return false;
};

module.exports = {
  handleEvaluationRoutes,
  handleAcademicEvaluationRoutes: handleEvaluationRoutes,
  resolveTrackKeyForCourse,
};