/**
 * ============================================================================
 * @file backend/academicEvaluations.js
 * @description Handles student academic evaluations (`students.evaluations` JSONB)
 * with automatic read-only locking for subjects submitted in `exam_submissions`,
 * server-side `0–20` clamping for `permissions`, multi-file `proof_files`
 * preservation, and Morning Devotion records (`public.student_devotions`).
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const MAX_PERMISSIONS = 20;

const clampPermissions = (rawVal) => {
  const parsed = parseInt(String(rawVal ?? '0'), 10);
  if (Number.isNaN(parsed) || parsed < 0) return '0';
  if (parsed > MAX_PERMISSIONS) return String(MAX_PERMISSIONS);
  return String(parsed);
};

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

const ADMITTED_LIFECYCLE_CODES = new Set([
  'ADMITTED_FEE_PENDING',
  'ACTIVE_ENROLLED',
  'EXAM_ELIGIBLE',
  'EXAM_COMPLETED',
  'GRADUATION_CLEARED',
  'PASSED_OUT',
]);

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

const getSubmittedExamSubjectsForStudent = async (studentRow) => {
  const trackKey = normalizeCourseToTrackKey(studentRow.course);
  const subRes = await pool.query(
    `SELECT DISTINCT LOWER(TRIM(subject)) AS subject
     FROM exam_submissions
     WHERE student_id = $1
        OR ($2 <> '' AND LOWER(TRIM(email)) = LOWER(TRIM($2)))`,
    [studentRow.id, String(studentRow.email || '').trim()]
  );

  if (subRes.rows.length === 0) return [];

  const submittedNames = subRes.rows.map((r) => r.subject).filter(Boolean);
  if (submittedNames.length === 0) return [];

  const matchedSubjectsRes = await pool.query(
    `SELECT id, subject_key, subject_name, track_key
     FROM public.course_subjects
     WHERE (
       LOWER(TRIM(subject_name)) = ANY($1::text[])
       OR LOWER(TRIM(subject_key)) = ANY($1::text[])
       OR EXISTS (
         SELECT 1 FROM unnest(COALESCE(aliases, ARRAY[]::text[])) AS al
         WHERE LOWER(TRIM(al)) = ANY($1::text[])
       )
     )
     ORDER BY CASE WHEN track_key = $2 THEN 0 ELSE 1 END, id ASC`,
    [submittedNames, trackKey || '']
  );

  const byKey = new Map();
  matchedSubjectsRes.rows.forEach((row) => {
    const k = String(row.subject_key || row.id).toLowerCase();
    if (!byKey.has(k)) {
      byKey.set(k, row);
    }
  });

  return Array.from(byKey.values());
};

const mergeExamSubmissionsIntoEvaluations = (evaluationsList, submittedSubjects) => {
  const list = Array.isArray(evaluationsList)
    ? evaluationsList.map((item) => {
        const files = normalizeProofFiles(item);
        return {
          ...item,
          permissions: clampPermissions(item?.permissions),
          proof_files: files,
          video_file_name: files.map((f) => f.name).join(', '),
          proof_file_url: files[0]?.url || '',
        };
      })
    : [];

  submittedSubjects.forEach((sub) => {
    const idx = list.findIndex(
      (item) =>
        Number(item?.subject_id) === Number(sub.id) ||
        String(item?.subject_key || '').trim().toLowerCase() ===
          String(sub.subject_key || '').trim().toLowerCase()
    );

    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        subject_id: Number(sub.id),
        subject_key: sub.subject_key,
        subject_label: sub.subject_name,
        exam: true,
        exam_locked: true,
      };
    } else {
      list.push({
        subject_id: Number(sub.id),
        subject_key: sub.subject_key,
        subject_label: sub.subject_name,
        exam: true,
        exam_locked: true,
        notes: false,
        classes: false,
        permissions: '0',
        proof_files: [],
        video_file_name: '',
        proof_file_url: '',
      });
    }
  });

  return list;
};

const canAccessStudentAcademics = async (authorizedUser, studentId, { requireWritable = false } = {}) => {
  if (['admin', 'faculty'].includes(authorizedUser.role)) {
    return true;
  }

  if (authorizedUser.role === 'student') {
    const res = await pool.query(
      `SELECT s.id, s.created_by_user_id, s.email, s.is_batch_admitted, s.office_decision,
              st.code AS status_code,
              COALESCE(st.can_access_portal, TRUE) AS can_access_portal,
              COALESCE(st.is_read_only, FALSE) AS is_read_only
       FROM public.students s
       LEFT JOIN public.admission_statuses st ON st.id = s.admission_status_id
       WHERE s.id = $1
       LIMIT 1;`,
      [studentId]
    );
    if (res.rows.length === 0) return false;
    const stu = res.rows[0];

    if (!stu.can_access_portal || stu.status_code === 'ON_HOLD') {
      return false;
    }
    if (requireWritable && stu.is_read_only) {
      return false;
    }

    const isOwnerById =
      stu.created_by_user_id &&
      Number(stu.created_by_user_id) === Number(authorizedUser.userId);
    const isOwnerByEmail =
      authorizedUser.email &&
      String(stu.email || '').trim().toLowerCase() ===
        String(authorizedUser.email).trim().toLowerCase();

    const isApprovedOrAdmitted =
      Boolean(stu.is_batch_admitted) ||
      ADMITTED_LIFECYCLE_CODES.has(String(stu.status_code || '').toUpperCase()) ||
      String(stu.office_decision || '').trim().toLowerCase() === 'approved';

    return Boolean((isOwnerById || isOwnerByEmail) && isApprovedOrAdmitted);
  }

  return false;
};

const handleAcademicEvaluationRoutes = async (req, res, url, parseBody) => {
  const evalMatch = url.pathname.match(/^\/api\/evaluations\/(\d+)$/);

  // 1. Fetch evaluations for a specific student ID
  if (evalMatch && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(evalMatch[1]);
    if (!Number.isInteger(studentId) || studentId < 1) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentAcademics(authorized, studentId, { requireWritable: false });
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Access denied for this student evaluation record' }));
      return true;
    }

    const studentRes = await pool.query(
      `SELECT id, email, course, evaluations FROM public.students WHERE id = $1 LIMIT 1;`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    const studentRow = studentRes.rows[0];
    const rawEvals = studentRow.evaluations;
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

    const submittedSubjects = await getSubmittedExamSubjectsForStudent(studentRow);
    const mergedEvaluations = mergeExamSubmissionsIntoEvaluations(
      evaluations,
      submittedSubjects
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mergedEvaluations));
    return true;
  }

  // 2. Save/update evaluations for a specific student ID
  if (evalMatch && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(evalMatch[1]);
    if (!Number.isInteger(studentId) || studentId < 1) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentAcademics(authorized, studentId, { requireWritable: true });
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Only Admin, Faculty, or an active admitted student owner can update evaluations.',
        })
      );
      return true;
    }

    const studentRes = await pool.query(
      `SELECT id, email, course FROM public.students WHERE id = $1 LIMIT 1;`,
      [studentId]
    );
    if (studentRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    const body = await parseBody(req);
    const incomingEvaluations = Array.isArray(body.evaluations) ? body.evaluations : [];

    const submittedSubjects = await getSubmittedExamSubjectsForStudent(studentRes.rows[0]);
    const enforcedEvaluations = mergeExamSubmissionsIntoEvaluations(
      incomingEvaluations,
      submittedSubjects
    );

    const updated = await pool.query(
      `UPDATE public.students
       SET evaluations = $1::jsonb
       WHERE id = $2
       RETURNING id, evaluations;`,
      [JSON.stringify(enforcedEvaluations), studentId]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations: updated.rows[0].evaluations }));
    return true;
  }

  // 3. Fetch Morning Devotion record for a specific student ID
  const devMatch = url.pathname.match(/^\/api\/student-devotions\/(\d+)$/);
  if (devMatch && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(devMatch[1]);
    if (!Number.isInteger(studentId) || studentId < 1) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentAcademics(authorized, studentId, { requireWritable: false });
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

  // 4. Save/update Morning Devotion record for a specific student ID
  if (devMatch && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(devMatch[1]);
    if (!Number.isInteger(studentId) || studentId < 1) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentAcademics(authorized, studentId, { requireWritable: true });
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Only Admin, Faculty, or an active admitted student owner can update devotions.',
        })
      );
      return true;
    }

    const body = await parseBody(req);

    const preaching = Boolean(body.preaching);
    const hosting = Boolean(body.hosting);
    const singing = Boolean(body.singing);
    const rawScore = Number(body.attendance_score ?? 0);
    const clampedScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(20, rawScore))
      : 0;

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