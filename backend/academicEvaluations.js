/**
 * ============================================================================
 * @file backend/academicEvaluations.js
 * @description Academic Evaluations, Proof PDF Uploads & Morning Devotions API
 *              routes for CBC Students Manager (normalized PostgreSQL schema).
 *
 *              Normalized Persistence:
 *              - `GET /api/evaluations/:studentId` &
 *                `PUT /api/evaluations/:studentId` read/write
 *                `public.student_evaluations` joined with
 *                `public.course_subjects` (no `students.evaluations` column).
 *              - `POST /api/evaluations/:studentId/proofs` stores PDF proofs
 *                in `public.student_evaluation_proofs`.
 *              - `GET /api/student-devotions/:studentId` &
 *                `PUT /api/student-devotions/:studentId` use
 *                `public.student_devotions`.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { pool, UPLOADS_DIR } = require('./db');
const { authorizeRoles } = require('./auth');

const MAX_PERMISSIONS = 20;
const MAX_PROOF_BYTES = 25 * 1024 * 1024;

const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROOF_BYTES, files: 10 },
});

const runMulterArray = (req, res, fieldName) =>
  new Promise((resolve, reject) => {
    proofUpload.array(fieldName)(req, res, (err) => {
      if (err) return reject(err);
      resolve(Array.isArray(req.files) ? req.files : []);
    });
  });

const hasPdfHeader = (buf) =>
  Buffer.isBuffer(buf) &&
  buf.length >= 5 &&
  buf.subarray(0, 5).toString('ascii') === '%PDF-';

const decodeUploadFilename = (rawName) => {
  const original = String(rawName || 'proof.pdf');
  if (!/[À-ÿ]/.test(original)) return original;
  try {
    const repaired = Buffer.from(original, 'latin1').toString('utf8');
    if (!repaired.includes('\ufffd') && /[^\u0000-\u024f]/.test(repaired)) {
      return repaired;
    }
  } catch {
    // Keep original if conversion fails
  }
  return original;
};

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

const isBtcCourse = (course) => resolveTrackKeyForCourse(course) === 'btc';

const parsePositiveInt = (rawId) => {
  if (rawId === null || rawId === undefined) return null;
  const str = String(rawId).trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

const toSafeNumber = (val, fallback = 0) => {
  if (val === null || val === undefined || String(val).trim() === '') {
    return fallback;
  }
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const clampPermissions = (rawVal) => {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return '0';
  const parsed = parseInt(String(rawVal), 10);
  if (Number.isNaN(parsed) || parsed < 0) return '0';
  if (parsed > MAX_PERMISSIONS) return String(MAX_PERMISSIONS);
  return String(parsed);
};

const normalizeProofFiles = (item) => {
  if (Array.isArray(item?.proof_files) && item.proof_files.length > 0) {
    return item.proof_files
      .filter((f) => f && f.name)
      .map((f) => ({
        name: decodeUploadFilename(String(f.name)),
        url: typeof f.url === 'string' ? f.url : '',
      }));
  }
  if (item?.video_file_name) {
    return [
      {
        name: decodeUploadFilename(String(item.video_file_name)),
        url: typeof item.proof_file_url === 'string' ? item.proof_file_url : '',
      },
    ];
  }
  return [];
};

let evaluationsSchemaCache = null;
const getEvaluationsColumns = async () => {
  if (evaluationsSchemaCache) return evaluationsSchemaCache;
  const res = await pool.query(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'student_evaluations'`
  );
  evaluationsSchemaCache = new Set(res.rows.map((r) => r.column_name));
  return evaluationsSchemaCache;
};

const getSubmittedExamSubjects = async (studentId, studentEmail) => {
  const submitted = new Set();
  try {
    const subRes = await pool.query(
      `SELECT DISTINCT UPPER(TRIM(COALESCE(subject, ''))) AS subject_upper
       FROM public.exam_submissions
       WHERE student_id = $1::int
          OR ($2 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM($2)))`,
      [studentId, String(studentEmail || '').trim()]
    );
    for (const r of subRes.rows || []) {
      if (r.subject_upper) submitted.add(r.subject_upper);
    }
  } catch {
    // Ignore if exam_submissions is not present yet
  }
  return submitted;
};

const loadProofsBySubjectForStudent = async (studentId) => {
  const map = new Map();
  try {
    const res = await pool.query(
      `SELECT subject_id, subject_key, file_name, file_url
       FROM public.student_evaluation_proofs
       WHERE student_id = $1::int AND deleted_at IS NULL
       ORDER BY uploaded_at ASC, id ASC`,
      [studentId]
    );
    for (const r of res.rows || []) {
      const key = String(r.subject_key || r.subject_id || '').trim();
      if (!key) continue;
      const list = map.get(key) || [];
      list.push({
        name: decodeUploadFilename(r.file_name || 'proof.pdf'),
        url: r.file_url || '',
      });
      map.set(key, list);
    }
  } catch {
    // Fallback if deleted_at column is absent on older DB
    try {
      const res = await pool.query(
        `SELECT subject_id, subject_key, file_name, file_url
         FROM public.student_evaluation_proofs
         WHERE student_id = $1::int
         ORDER BY uploaded_at ASC, id ASC`,
        [studentId]
      );
      for (const r of res.rows || []) {
        const key = String(r.subject_key || r.subject_id || '').trim();
        if (!key) continue;
        const list = map.get(key) || [];
        list.push({
          name: decodeUploadFilename(r.file_name || 'proof.pdf'),
          url: r.file_url || '',
        });
        map.set(key, list);
      }
    } catch {
      // Ignore if proofs table is absent
    }
  }
  return map;
};

const authorizeStudentAccess = async (req, res, studentId, allowedRoles) => {
  const authorized = authorizeRoles(req, res, ...allowedRoles);
  if (!authorized) return null;

  if (['admin', 'faculty'].includes(authorized.role)) {
    return authorized;
  }

  const ownRes = await pool.query(
    `SELECT id FROM public.students
     WHERE id = $1::int
       AND deleted_at IS NULL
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

const resolveSubjectId = async (client, item) => {
  const explicitId = parsePositiveInt(item?.subject_id);
  if (explicitId) return explicitId;

  const subKey = String(item?.subject_key || '').trim();
  const subLabel = String(item?.subject_label || '').trim();
  if (!subKey && !subLabel) return null;

  const res = await client.query(
    `SELECT id
     FROM public.course_subjects
     WHERE LOWER(TRIM(subject_key)) = LOWER($1)
        OR LOWER(TRIM(subject_name)) = LOWER($2)
     ORDER BY id ASC
     LIMIT 1`,
    [subKey || subLabel, subLabel || subKey]
  );
  return res.rows[0]?.id ?? null;
};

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
        `SELECT id FROM public.students WHERE id = $1::int AND deleted_at IS NULL LIMIT 1`,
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
        `SELECT id FROM public.students WHERE id = $1::int AND deleted_at IS NULL LIMIT 1`,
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
      const actorId = Number(authorized.userId) || null;

      const savedRes = await pool.query(
        `INSERT INTO public.student_devotions
           (student_id, preaching, hosting, singing, attendance_score, updated_at, updated_by_user_id)
         VALUES ($1::int, $2, $3, $4, $5, NOW(), $6)
         ON CONFLICT (student_id) DO UPDATE SET
           preaching = EXCLUDED.preaching,
           hosting = EXCLUDED.hosting,
           singing = EXCLUDED.singing,
           attendance_score = EXCLUDED.attendance_score,
           updated_at = NOW(),
           updated_by_user_id = EXCLUDED.updated_by_user_id
         RETURNING student_id, preaching, hosting, singing, attendance_score, updated_at`,
        [studentId, preaching, hosting, singing, clampedScore, actorId]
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

  // Multipart evaluation proof upload: POST /api/evaluations/:studentId/proofs
  const proofUploadMatch = pathname.match(/^\/api\/evaluations\/(\d+)\/proofs$/);
  if (proofUploadMatch) {
    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Method not allowed.' }));
      return true;
    }

    const studentId = parsePositiveInt(proofUploadMatch[1]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID.' }));
      return true;
    }

    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const stuRes = await pool.query(
      `SELECT id FROM public.students WHERE id = $1::int AND deleted_at IS NULL LIMIT 1`,
      [studentId]
    );
    if (stuRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    let files = [];
    try {
      files = await runMulterArray(req, res, 'files');
    } catch (err) {
      const status = err?.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            err?.code === 'LIMIT_FILE_SIZE'
              ? 'PDF exceeds the 25 MB limit.'
              : err?.message || 'Invalid multipart upload.',
        })
      );
      return true;
    }

    const subjectKey = String(req.body?.subject_key || '').trim();
    const subjectId = parsePositiveInt(req.body?.subject_id);

    if (!subjectKey || files.length === 0) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'subject_key and at least one PDF file are required.',
        })
      );
      return true;
    }

    const savedProofs = [];
    for (const file of files) {
      const displayName = decodeUploadFilename(file.originalname || 'proof.pdf');
      const looksLikePdf =
        file.mimetype === 'application/pdf' ||
        displayName.toLowerCase().endsWith('.pdf');
      if (!looksLikePdf || !hasPdfHeader(file.buffer)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Invalid PDF file: ${displayName}` }));
        return true;
      }

      const safeName = displayName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const safeSubject = subjectKey.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageKey = `evaluation-proofs/${studentId}/${safeSubject}/${crypto.randomUUID()}-${safeName}`;
      const diskPath = path.join(UPLOADS_DIR, storageKey);

      fs.mkdirSync(path.dirname(diskPath), { recursive: true });
      fs.writeFileSync(diskPath, file.buffer);

      const fileUrl = `/uploads/${storageKey.replace(/\\/g, '/')}`;

      await pool.query(
        `INSERT INTO public.student_evaluation_proofs (
           student_id, subject_id, subject_key, storage_key, file_url,
           file_name, mime_type, size_bytes, uploaded_at
         )
         VALUES ($1::int, $2, $3, $4, $5, $6, 'application/pdf', $7, NOW())
         ON CONFLICT ON CONSTRAINT uq_eval_proofs_student_subject_file DO UPDATE SET
           subject_id = EXCLUDED.subject_id,
           storage_key = EXCLUDED.storage_key,
           file_url = EXCLUDED.file_url,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           uploaded_at = NOW()`,
        [
          studentId,
          subjectId,
          subjectKey,
          storageKey,
          fileUrl,
          displayName,
          file.buffer.length,
        ]
      );

      savedProofs.push({
        name: displayName,
        url: fileUrl,
        storage_key: storageKey,
        mime_type: 'application/pdf',
        size_bytes: file.buffer.length,
      });
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, proofs: savedProofs }));
    return true;
  }

  // Normalized per-student evaluation checklist: GET & PUT /api/evaluations/:studentId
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
      `SELECT id, email FROM public.students WHERE id = $1::int AND deleted_at IS NULL LIMIT 1`,
      [targetId]
    );
    if (stuRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    const cols = await getEvaluationsColumns();
    const hasPermissions = cols.has('permissions');
    const hasSubjectKey = cols.has('subject_key');
    const hasDeletedAt = cols.has('deleted_at');

    const evalRes = await pool.query(
      `SELECT
         se.id,
         se.student_id,
         se.subject_id,
         ${hasSubjectKey ? "COALESCE(se.subject_key, cs.subject_key, '') AS subject_key" : "COALESCE(cs.subject_key, '') AS subject_key"},
         COALESCE(cs.subject_name, ${hasSubjectKey ? "se.subject_key" : "''"}, '') AS subject_label,
         COALESCE(se.exam, FALSE) AS exam,
         COALESCE(se.notes, FALSE) AS notes,
         COALESCE(se.classes, FALSE) AS classes,
         ${hasPermissions ? "COALESCE(se.permissions, '0') AS permissions" : "'0'::text AS permissions"},
         COALESCE(se.video_file_name, '') AS video_file_name
       FROM public.student_evaluations se
       LEFT JOIN public.course_subjects cs ON cs.id = se.subject_id
       WHERE se.student_id = $1::int
         ${hasDeletedAt ? 'AND se.deleted_at IS NULL' : ''}
       ORDER BY se.id ASC`,
      [targetId]
    );

    const submittedSubjects = await getSubmittedExamSubjects(
      targetId,
      stuRes.rows[0].email
    );
    const proofsMap = await loadProofsBySubjectForStudent(targetId);

    const evaluations = evalRes.rows.map((row) => {
      const subKey = String(row.subject_key || row.subject_label || row.subject_id || '').trim();
      const labelUpper = String(row.subject_label || '').trim().toUpperCase();
      const keyUpper = subKey.toUpperCase();
      const hasSubmission =
        (labelUpper && submittedSubjects.has(labelUpper)) ||
        (keyUpper && submittedSubjects.has(keyUpper));

      const files =
        proofsMap.get(subKey) ||
        proofsMap.get(String(row.subject_id || '')) ||
        normalizeProofFiles(row);

      return {
        subject_id: row.subject_id ?? null,
        subject_key: subKey,
        subject_label: row.subject_label || subKey,
        notes: Boolean(row.notes),
        classes: Boolean(row.classes),
        exam: Boolean(row.exam || hasSubmission),
        exam_locked: Boolean(hasSubmission),
        permissions: clampPermissions(row.permissions),
        proof_files: files,
        video_file_name: files.map((f) => f.name).join(', ') || row.video_file_name || '',
        proof_file_url: files[0]?.url || '',
      };
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations }));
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
      `SELECT id, email FROM public.students WHERE id = $1::int AND deleted_at IS NULL LIMIT 1`,
      [targetId]
    );
    if (stuRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    const body = await parseBody(req);
    const incomingList = Array.isArray(body.evaluations) ? body.evaluations : [];
    const cols = await getEvaluationsColumns();
    const hasPermissions = cols.has('permissions');
    const hasSubjectKey = cols.has('subject_key');
    const actorId = Number(authorized.userId) || null;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const item of incomingList) {
        const subjectId = await resolveSubjectId(client, item);
        if (!subjectId) continue;

        const subKey = String(item?.subject_key || item?.subject_label || '').trim();
        const files = normalizeProofFiles(item);
        const videoFileName = files.map((f) => f.name).join(', ');
        const perms = clampPermissions(item?.permissions);

        const existingRow = await client.query(
          `SELECT id
           FROM public.student_evaluations
           WHERE student_id = $1::int AND subject_id = $2::int
           ORDER BY id ASC
           LIMIT 1`,
          [targetId, subjectId]
        );

        if (existingRow.rows[0]) {
          await client.query(
            `UPDATE public.student_evaluations
             SET exam = $1,
                 notes = $2,
                 classes = $3,
                 video_file_name = $4,
                 ${hasSubjectKey ? 'subject_key = COALESCE(NULLIF($5, \'\'), subject_key),' : ''}
                 ${hasPermissions ? `permissions = $${hasSubjectKey ? 6 : 5},` : ''}
                 updated_at = NOW(),
                 updated_by_user_id = $${hasSubjectKey ? (hasPermissions ? 7 : 6) : (hasPermissions ? 6 : 5)}
             WHERE id = $${hasSubjectKey ? (hasPermissions ? 8 : 7) : (hasPermissions ? 7 : 6)}`,
            hasSubjectKey && hasPermissions
              ? [
                  Boolean(item?.exam),
                  Boolean(item?.notes),
                  Boolean(item?.classes),
                  videoFileName,
                  subKey,
                  perms,
                  actorId,
                  existingRow.rows[0].id,
                ]
              : hasSubjectKey
                ? [
                    Boolean(item?.exam),
                    Boolean(item?.notes),
                    Boolean(item?.classes),
                    videoFileName,
                    subKey,
                    actorId,
                    existingRow.rows[0].id,
                  ]
                : hasPermissions
                  ? [
                      Boolean(item?.exam),
                      Boolean(item?.notes),
                      Boolean(item?.classes),
                      videoFileName,
                      perms,
                      actorId,
                      existingRow.rows[0].id,
                    ]
                  : [
                      Boolean(item?.exam),
                      Boolean(item?.notes),
                      Boolean(item?.classes),
                      videoFileName,
                      actorId,
                      existingRow.rows[0].id,
                    ]
          );
        } else {
          await client.query(
            `INSERT INTO public.student_evaluations (
               student_id, subject_id, exam, notes, classes, video_file_name,
               ${hasSubjectKey ? 'subject_key,' : ''}
               ${hasPermissions ? 'permissions,' : ''}
               updated_at, updated_by_user_id
             )
             VALUES (
               $1::int, $2::int, $3, $4, $5, $6,
               ${hasSubjectKey ? '$7,' : ''}
               ${hasPermissions ? (hasSubjectKey ? '$8,' : '$7,') : ''}
               NOW(), $${hasSubjectKey ? (hasPermissions ? 9 : 8) : (hasPermissions ? 8 : 7)}
             )`,
            hasSubjectKey && hasPermissions
              ? [
                  targetId,
                  subjectId,
                  Boolean(item?.exam),
                  Boolean(item?.notes),
                  Boolean(item?.classes),
                  videoFileName,
                  subKey,
                  perms,
                  actorId,
                ]
              : hasSubjectKey
                ? [
                    targetId,
                    subjectId,
                    Boolean(item?.exam),
                    Boolean(item?.notes),
                    Boolean(item?.classes),
                    videoFileName,
                    subKey,
                    actorId,
                  ]
                : hasPermissions
                  ? [
                      targetId,
                      subjectId,
                      Boolean(item?.exam),
                      Boolean(item?.notes),
                      Boolean(item?.classes),
                      videoFileName,
                      perms,
                      actorId,
                    ]
                  : [
                      targetId,
                      subjectId,
                      Boolean(item?.exam),
                      Boolean(item?.notes),
                      Boolean(item?.classes),
                      videoFileName,
                      actorId,
                    ]
          );
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    // Re-read normalized rows so response matches DB state
    const colsAfter = await getEvaluationsColumns();
    const evalRes = await pool.query(
      `SELECT
         se.id,
         se.student_id,
         se.subject_id,
         ${colsAfter.has('subject_key') ? "COALESCE(se.subject_key, cs.subject_key, '') AS subject_key" : "COALESCE(cs.subject_key, '') AS subject_key"},
         COALESCE(cs.subject_name, ${colsAfter.has('subject_key') ? "se.subject_key" : "''"}, '') AS subject_label,
         COALESCE(se.exam, FALSE) AS exam,
         COALESCE(se.notes, FALSE) AS notes,
         COALESCE(se.classes, FALSE) AS classes,
         ${colsAfter.has('permissions') ? "COALESCE(se.permissions, '0') AS permissions" : "'0'::text AS permissions"},
         COALESCE(se.video_file_name, '') AS video_file_name
       FROM public.student_evaluations se
       LEFT JOIN public.course_subjects cs ON cs.id = se.subject_id
       WHERE se.student_id = $1::int
       ORDER BY se.id ASC`,
      [targetId]
    );

    const submittedSubjects = await getSubmittedExamSubjects(
      targetId,
      stuRes.rows[0].email
    );
    const proofsMap = await loadProofsBySubjectForStudent(targetId);

    const evaluations = evalRes.rows.map((row) => {
      const subKey = String(row.subject_key || row.subject_label || row.subject_id || '').trim();
      const labelUpper = String(row.subject_label || '').trim().toUpperCase();
      const keyUpper = subKey.toUpperCase();
      const hasSubmission =
        (labelUpper && submittedSubjects.has(labelUpper)) ||
        (keyUpper && submittedSubjects.has(keyUpper));
      const files =
        proofsMap.get(subKey) ||
        proofsMap.get(String(row.subject_id || '')) ||
        normalizeProofFiles(row);

      return {
        subject_id: row.subject_id ?? null,
        subject_key: subKey,
        subject_label: row.subject_label || subKey,
        notes: Boolean(row.notes),
        classes: Boolean(row.classes),
        exam: Boolean(row.exam || hasSubmission),
        exam_locked: Boolean(hasSubmission),
        permissions: clampPermissions(row.permissions),
        proof_files: files,
        video_file_name: files.map((f) => f.name).join(', ') || row.video_file_name || '',
        proof_file_url: files[0]?.url || '',
      };
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, evaluations }));
    return true;
  }

  return false;
};

module.exports = {
  handleEvaluationRoutes,
  handleAcademicEvaluationRoutes: handleEvaluationRoutes,
  resolveTrackKeyForCourse,
};