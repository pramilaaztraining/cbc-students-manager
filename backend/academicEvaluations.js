const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

/**
 * Verifies whether the authenticated user can read or update a student's
 * academic evaluations and Morning Devotion record:
 *  - 'admin' and 'faculty' can read and update any student record.
 *  - 'student' can read and update ONLY their own batch-admitted student record
 *    (matched by created_by_user_id or email).
 */
const canAccessStudentAcademics = async (authorizedUser, studentId) => {
  if (['admin', 'faculty'].includes(authorizedUser.role)) {
    return true;
  }

  if (authorizedUser.role === 'student') {
    const res = await pool.query(
      `SELECT id, created_by_user_id, email, is_batch_admitted
       FROM public.students
       WHERE id = $1
       LIMIT 1;`,
      [studentId]
    );
    if (res.rows.length === 0) return false;
    const stu = res.rows[0];

    const isOwnerById =
      stu.created_by_user_id &&
      Number(stu.created_by_user_id) === Number(authorizedUser.userId);
    const isOwnerByEmail =
      authorizedUser.email &&
      String(stu.email || '').trim().toLowerCase() ===
        String(authorizedUser.email).trim().toLowerCase();

    return Boolean((isOwnerById || isOwnerByEmail) && stu.is_batch_admitted);
  }

  return false;
};

/**
 * Handles routes for:
 * - GET /api/professors (from public.professors)
 * - GET /api/professor-subjects (joined from public.professor_subjects + public.subjects + public.professors)
 * - GET & PUT /api/evaluations/:studentId
 * - GET & PUT /api/student-devotions/:studentId
 */
const handleAcademicEvaluationRoutes = async (req, res, url, parseBody) => {
  // 1. Return all professors from public.professors
  if (url.pathname === '/api/professors' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const result = await pool.query(`
      SELECT professor_id, lecturer_key, lecturer_name
      FROM public.professors
      ORDER BY professor_id ASC;
    `);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows));
    return true;
  }

  // 2. Return professor-to-subject mappings joined with subject_key and subject_label
  if (url.pathname === '/api/professor-subjects' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const result = await pool.query(`
      SELECT
        ps.id,
        ps.professor_id,
        ps.subject_id,
        s.subject_key,
        s.subject_label,
        p.lecturer_key,
        p.lecturer_name
      FROM public.professor_subjects ps
      INNER JOIN public.subjects s
        ON s.subject_id = ps.subject_id
      INNER JOIN public.professors p
        ON p.professor_id = ps.professor_id
      ORDER BY ps.professor_id ASC, ps.subject_id ASC;
    `);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows));
    return true;
  }

  // 3. Fetch evaluations for a specific student ID
  const evalMatch = url.pathname.match(/^\/api\/evaluations\/(\d+)$/);
  if (evalMatch && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(evalMatch[1]);
    const allowed = await canAccessStudentAcademics(authorized, studentId);
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Access denied for this student evaluation record' }));
      return true;
    }

    const studentRes = await pool.query(
      `SELECT id, evaluations FROM public.students WHERE id = $1 LIMIT 1;`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    const rawEvals = studentRes.rows[0].evaluations;
    let evaluations = [];
    if (Array.isArray(rawEvals)) {
      evaluations = rawEvals;
    } else if (typeof rawEvals === 'string' && rawEvals.trim()) {
      try {
        evaluations = JSON.parse(rawEvals);
      } catch {
        evaluations = [];
      }
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(evaluations));
    return true;
  }

  // 4. Save/update evaluations for a specific student ID (Admin, Faculty, or Student Owner)
  if (evalMatch && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(evalMatch[1]);
    const allowed = await canAccessStudentAcademics(authorized, studentId);
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Only Admin, Faculty, or the batch-admitted student owner can update evaluations.',
        })
      );
      return true;
    }

    const body = await parseBody(req);
    const evaluationsArray = Array.isArray(body.evaluations) ? body.evaluations : [];

    const updated = await pool.query(
      `UPDATE public.students
       SET evaluations = $1::jsonb
       WHERE id = $2
       RETURNING id, evaluations;`,
      [JSON.stringify(evaluationsArray), studentId]
    );

    if (updated.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations: updated.rows[0].evaluations }));
    return true;
  }

  // 5. Fetch Morning Devotion record for a specific student ID
  const devMatch = url.pathname.match(/^\/api\/student-devotions\/(\d+)$/);
  if (devMatch && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(devMatch[1]);
    const allowed = await canAccessStudentAcademics(authorized, studentId);
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Access denied for this student devotion record' }));
      return true;
    }

    const devRes = await pool.query(
      `SELECT student_id, preaching, hosting, singing, attendance_score, updated_at
       FROM public.student_devotions
       WHERE student_id = $1
       LIMIT 1;`,
      [studentId]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify(
        devRes.rows[0] || {
          student_id: studentId,
          preaching: false,
          hosting: false,
          singing: false,
          attendance_score: 0,
        }
      )
    );
    return true;
  }

  // 6. Save/update Morning Devotion record for a specific student ID (Admin, Faculty, or Student Owner)
  if (devMatch && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(devMatch[1]);
    const allowed = await canAccessStudentAcademics(authorized, studentId);
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Only Admin, Faculty, or the batch-admitted student owner can update devotions.',
        })
      );
      return true;
    }

    const body = await parseBody(req);

    const preaching = Boolean(body.preaching);
    const hosting = Boolean(body.hosting);
    const singing = Boolean(body.singing);
    const clampedScore = Math.max(0, Math.min(20, Number(body.attendance_score || 0)));

    const saved = await pool.query(
      `INSERT INTO public.student_devotions (
         student_id, preaching, hosting, singing, attendance_score, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id) DO UPDATE
       SET preaching = EXCLUDED.preaching,
           hosting = EXCLUDED.hosting,
           singing = EXCLUDED.singing,
           attendance_score = EXCLUDED.attendance_score,
           updated_at = CURRENT_TIMESTAMP
       RETURNING student_id, preaching, hosting, singing, attendance_score, updated_at;`,
      [studentId, preaching, hosting, singing, clampedScore]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(saved.rows[0]));
    return true;
  }

  return false;
};

module.exports = {
  handleAcademicEvaluationRoutes,
};