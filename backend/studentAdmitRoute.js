/**
 * ============================================================================
 * @file backend/studentAdmitRoute.js
 * @description Dedicated route handler for PUT/PATCH /api/students/:id/admit.
 *              Separates admission/batch/course transition logic (foreign-key
 *              resolution, active BTC batch validation, automatic roll-number
 *              recomputation on course/batch change, office review upsert, and
 *              status history) from general CRUD in backend/studentDetails.js.
 *
 * Updates in this revision:
 *  - Enforces explicit soft-delete guard (`AND deleted_at IS NULL`) on the
 *    `UPDATE public.students` statement so soft-deleted rows cannot be
 *    mutated during an admission transition.
 *  - Rejects legacy `DRAFT` admission status codes (`400`) in favor of
 *    `PENDING_ADMISSION`.
 * ============================================================================
 */

const { pool, setAuditActor } = require('./db');
const { authorizeRoles } = require('./auth');

const sendJson = (res, statusCode, payload) => {
  if (!res.headersSent) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    });
  }
  res.end(JSON.stringify(payload));
};

const toPositiveIntOrNull = (val) => {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

const normalizeCourseLookup = (rawCourse) =>
  String(rawCourse || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const normalizeBatchKey = (rawBatch) =>
  String(rawBatch || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

const isBtcValue = (rawCourse, trackKey = '') => {
  const combined = `${String(rawCourse || '')} ${String(trackKey || '')}`.toLowerCase();
  return /\bbtc\b/.test(combined) || combined.includes('bible_training');
};

const formatBatchToken = (rawToken) => {
  const clean = String(rawToken || '').trim();
  if (!clean || /^pending$/i.test(clean)) return 'PENDING';
  if (/^\d+$/.test(clean)) return clean.padStart(2, '0');
  return clean;
};

const extractBatchNumber = (batchRow) => {
  if (!batchRow) return '';
  const candidates = [
    batchRow.batch_code,
    batchRow.batch_name,
    batchRow.id != null ? String(batchRow.id) : '',
  ];
  for (const raw of candidates) {
    const match = String(raw || '').match(/(\d+)/);
    if (match) return formatBatchToken(match[1]);
  }
  return '';
};

const buildNonBtcCourseCode = (courseName, trackKey) => {
  const raw = String(trackKey || courseName || 'GEN')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return raw || 'GEN';
};

async function resolveCourse(client, { courseId, courseLabel }) {
  const explicitId = toPositiveIntOrNull(courseId);
  if (explicitId) {
    const byId = await client.query(
      `
      SELECT id, course_name, track_key
      FROM public.courses
      WHERE id = $1
        AND COALESCE(is_active, TRUE) = TRUE
      LIMIT 1
      `,
      [explicitId]
    );
    if (byId.rows[0]) return byId.rows[0];
  }

  const clean = String(courseLabel || '').trim();
  if (!clean) return null;

  const key = normalizeCourseLookup(clean);
  const byLabel = await client.query(
    `
    SELECT id, course_name, track_key
    FROM public.courses
    WHERE COALESCE(is_active, TRUE) = TRUE
      AND (
        LOWER(TRIM(track_key)) = $1
        OR LOWER(TRIM(course_name)) = LOWER(TRIM($2))
      )
    ORDER BY id ASC
    LIMIT 1
    `,
    [key, clean]
  );
  return byLabel.rows[0] || null;
}

async function resolveBatch(client, { batchId, batchLabel }) {
  const explicitId = toPositiveIntOrNull(batchId);
  if (explicitId) {
    const byId = await client.query(
      `
      SELECT id, batch_code, batch_name, status, is_active, is_closed
      FROM public.batches
      WHERE id = $1
      LIMIT 1
      `,
      [explicitId]
    );
    if (byId.rows[0]) return byId.rows[0];
  }

  const clean = String(batchLabel || '').trim();
  if (!clean) return null;

  const compact = normalizeBatchKey(clean);
  const numMatch = clean.match(/(\d+)/);
  const batchNum = numMatch ? String(Number(numMatch[1])) : '';

  const res = await client.query(
    `
    SELECT id, batch_code, batch_name, status, is_active, is_closed
    FROM public.batches
    WHERE LOWER(TRIM(batch_name)) = LOWER(TRIM($1))
       OR LOWER(TRIM(batch_code)) = LOWER(TRIM($1))
       OR regexp_replace(LOWER(COALESCE(batch_name, '')), '[^a-z0-9]+', '', 'g') = $2
       OR regexp_replace(LOWER(COALESCE(batch_code, '')), '[^a-z0-9]+', '', 'g') = $2
       OR (
         $3 <> ''
         AND (
           regexp_replace(COALESCE(batch_code, ''), '\\D', '', 'g') = $3
           OR regexp_replace(COALESCE(batch_name, ''), '\\D', '', 'g') = $3
         )
       )
    ORDER BY
      COALESCE(is_active, TRUE) DESC,
      COALESCE(is_closed, FALSE) ASC,
      id ASC
    LIMIT 1
    `,
    [clean, compact, batchNum]
  );

  return res.rows[0] || null;
}

async function resolveAdmissionStatusId(client, explicitId, explicitCode) {
  const numericId = toPositiveIntOrNull(explicitId);
  if (numericId) {
    const check = await client.query(
      `SELECT id, code FROM public.admission_statuses WHERE id = $1 LIMIT 1`,
      [numericId]
    );
    if (check.rows[0]?.id && String(check.rows[0]?.code || '').toUpperCase() !== 'DRAFT') {
      return check.rows[0].id;
    }
  }

  const code = String(explicitCode || '').trim().toUpperCase();
  if (!code || code === 'DRAFT') return null;

  const byCode = await client.query(
    `SELECT id FROM public.admission_statuses WHERE UPPER(TRIM(code)) = $1 AND COALESCE(is_active, TRUE) = TRUE LIMIT 1`,
    [code]
  );
  return byCode.rows[0]?.id ?? null;
}

/**
 * Formats roll numbers strictly as:
 * - BTC: BTC_<2DigitBatchNumber>_<Student_ID> (e.g., BTC_08_24)
 * - Non-BTC: CBC_<Course>_<Year>_<Student_ID>
 */
function buildStudentRollNo({
  studentId,
  isBtc,
  batchNumber,
  courseCode,
  year,
}) {
  const id = Number(studentId);
  if (!Number.isSafeInteger(id) || id <= 0) return '';
  if (isBtc) {
    const batchToken = formatBatchToken(batchNumber);
    return `BTC_${batchToken}_${id}`;
  }
  const courseToken = buildNonBtcCourseCode(courseCode, '');
  const yearToken = /^\d{4}$/.test(String(year || '').trim())
    ? String(year).trim()
    : String(new Date().getFullYear());
  return `CBC_${courseToken}_${yearToken}_${id}`;
}

async function handleStudentAdmitRoute(req, res, url, parseBody) {
  const match = url.pathname.match(/^\/api\/students\/(\d+)\/admit$/);
  if (!match) return false;

  if (req.method !== 'PUT' && req.method !== 'PATCH') {
    sendJson(res, 405, {
      error: 'Method not allowed. Use PUT /api/students/:id/admit.',
    });
    return true;
  }

  const adminUser = authorizeRoles(req, res, 'admin');
  if (!adminUser) return true;

  const studentId = Number(match[1]);
  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    sendJson(res, 400, { error: 'Invalid student ID.' });
    return true;
  }

  let body;
  try {
    body = await parseBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return true;
  }

  const safeBody = body && typeof body === 'object' ? body : {};
  const requestedStatusCode = String(
    safeBody.admission_status_code || safeBody.status_code || ''
  )
    .trim()
    .toUpperCase();

  if (requestedStatusCode === 'DRAFT') {
    sendJson(res, 400, {
      error: 'DRAFT admission status is no longer supported; use PENDING_ADMISSION.',
    });
    return true;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditActor(client, adminUser.userId || adminUser.id);

    const existingRes = await client.query(
      `
      SELECT
        s.id,
        s.course_id,
        s.batch_id,
        s.admission_status_id,
        s.is_batch_admitted,
        s.admitted_at,
        s.roll_no,
        s.created_at,
        c.course_name AS existing_course_name,
        c.track_key AS existing_track_key
      FROM public.students s
      LEFT JOIN public.courses c ON c.id = s.course_id
      WHERE s.id = $1
        AND s.deleted_at IS NULL
      FOR UPDATE OF s
      `,
      [studentId]
    );

    if (existingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      sendJson(res, 404, { error: 'Student not found.' });
      return true;
    }

    const existing = existingRes.rows[0];

    const hasCourseInput =
      Object.prototype.hasOwnProperty.call(safeBody, 'course_id') ||
      Object.prototype.hasOwnProperty.call(safeBody, 'course');

    let resolvedCourseId = existing.course_id;
    let resolvedCourseName = existing.existing_course_name || '';
    let resolvedTrackKey = existing.existing_track_key || '';

    if (hasCourseInput) {
      const courseRow = await resolveCourse(client, {
        courseId: safeBody.course_id,
        courseLabel: safeBody.course,
      });
      if (courseRow) {
        resolvedCourseId = courseRow.id;
        resolvedCourseName = courseRow.course_name || '';
        resolvedTrackKey = courseRow.track_key || '';
      } else if (safeBody.course_id || String(safeBody.course || '').trim()) {
        await client.query('ROLLBACK');
        sendJson(res, 400, {
          error: `Course "${safeBody.course || safeBody.course_id}" was not found in public.courses.`,
        });
        return true;
      }
    }

    const rowIsBtc =
      isBtcValue(resolvedCourseName, resolvedTrackKey) ||
      isBtcValue(safeBody.course, '') ||
      (!hasCourseInput && /^BTC_/i.test(String(existing.roll_no || '').trim()));

    const rawDecision = String(safeBody.office_decision || 'Approved').trim();
    const normalizedDecision = ['approved', 'rejected', 'pending'].includes(
      rawDecision.toLowerCase()
    )
      ? rawDecision.charAt(0).toUpperCase() + rawDecision.slice(1).toLowerCase()
      : 'Approved';

    const hasBatchInput =
      Object.prototype.hasOwnProperty.call(safeBody, 'batch_id') ||
      Object.prototype.hasOwnProperty.call(safeBody, 'batch');

    let resolvedBatchId = rowIsBtc ? existing.batch_id : null;
    let resolvedBatchRow = null;
    const rawBatchLabel = String(safeBody.batch || '').trim();
    const isUnassignedBatchLabel = /^(pending|to be assigned|unassigned)/i.test(rawBatchLabel);

    if (!rowIsBtc) {
      resolvedBatchId = null;
    } else if (hasBatchInput) {
      const explicitBatchId = toPositiveIntOrNull(safeBody.batch_id);

      if (!explicitBatchId && (!rawBatchLabel || isUnassignedBatchLabel)) {
        resolvedBatchId = null;
      } else {
        resolvedBatchRow = await resolveBatch(client, {
          batchId: explicitBatchId,
          batchLabel: rawBatchLabel,
        });
        if (!resolvedBatchRow) {
          await client.query('ROLLBACK');
          sendJson(res, 400, {
            error: `Batch "${rawBatchLabel || explicitBatchId}" was not found in public.batches.`,
          });
          return true;
        }
        resolvedBatchId = resolvedBatchRow.id;
      }
    } else if (resolvedBatchId) {
      resolvedBatchRow = await resolveBatch(client, { batchId: resolvedBatchId });
    }

    if (normalizedDecision === 'Approved' && rowIsBtc) {
      if (!resolvedBatchId || !resolvedBatchRow || isUnassignedBatchLabel) {
        await client.query('ROLLBACK');
        sendJson(res, 400, {
          error: 'An active batch (batch_id or batch) is required to admit a BTC student.',
        });
        return true;
      }
      const batchClosed =
        resolvedBatchRow.is_closed === true ||
        resolvedBatchRow.is_active === false ||
        String(resolvedBatchRow.status || '').toLowerCase() === 'closed';
      if (batchClosed) {
        await client.query('ROLLBACK');
        sendJson(res, 400, {
          error: `Batch "${resolvedBatchRow.batch_name || resolvedBatchRow.batch_code}" is closed or inactive.`,
        });
        return true;
      }
    }

    const courseChanged =
      Number(resolvedCourseId || 0) !== Number(existing.course_id || 0);
    const batchChanged =
      Number(resolvedBatchId || 0) !== Number(existing.batch_id || 0);
    const previousRollNo = String(existing.roll_no || '').trim();

    let nextRollNo = previousRollNo;
    if (normalizedDecision !== 'Rejected') {
      if (rowIsBtc && resolvedBatchId) {
        const batchNum = extractBatchNumber(resolvedBatchRow);
        const normalizedBatchPrefix = formatBatchToken(batchNum);
        const expectedRoll = buildStudentRollNo({
          studentId,
          isBtc: true,
          batchNumber: normalizedBatchPrefix,
        });
        if (
          courseChanged ||
          batchChanged ||
          !previousRollNo ||
          /^BTC_PENDING_/i.test(previousRollNo) ||
          !previousRollNo.toUpperCase().startsWith(`BTC_${normalizedBatchPrefix}_`)
        ) {
          nextRollNo = expectedRoll;
        }
      } else if (!rowIsBtc) {
        const year = existing.admitted_at
          ? new Date(existing.admitted_at).getFullYear()
          : existing.created_at
            ? new Date(existing.created_at).getFullYear()
            : new Date().getFullYear();
        const courseCode = buildNonBtcCourseCode(resolvedCourseName, resolvedTrackKey);
        const expectedRoll = buildStudentRollNo({
          studentId,
          isBtc: false,
          courseCode,
          year,
        });
        if (
          courseChanged ||
          !previousRollNo ||
          /^BTC_/i.test(previousRollNo) ||
          !previousRollNo.toUpperCase().startsWith(`CBC_${courseCode}_`)
        ) {
          nextRollNo = expectedRoll;
        }
      }
    }

    const isBatchAdmitted =
      normalizedDecision === 'Rejected'
        ? false
        : rowIsBtc
          ? Boolean(resolvedBatchId)
          : false;

    const nextAdmittedAt =
      normalizedDecision === 'Rejected'
        ? existing.admitted_at
        : existing.admitted_at || new Date().toISOString();

    const actorId = adminUser.userId || adminUser.id || null;
    const resolvedStatusId =
      (await resolveAdmissionStatusId(
        client,
        safeBody.admission_status_id,
        safeBody.admission_status_code
      )) || existing.admission_status_id;

    const updateRes = await client.query(
      `
      UPDATE public.students
      SET
        course_id = $1,
        batch_id = $2,
        roll_no = $3,
        is_batch_admitted = $4,
        admitted_at = $5,
        admission_status_id = COALESCE($6, admission_status_id),
        updated_at = NOW(),
        updated_by_user_id = $7
      WHERE id = $8
        AND deleted_at IS NULL
      RETURNING id
      `,
      [
        resolvedCourseId,
        resolvedBatchId,
        nextRollNo || null,
        isBatchAdmitted,
        nextAdmittedAt,
        resolvedStatusId,
        actorId,
        studentId,
      ]
    );

    if (updateRes.rows.length === 0) {
      await client.query('ROLLBACK');
      sendJson(res, 404, { error: 'Student not found or already deleted.' });
      return true;
    }

    const reviewerName =
      adminUser.full_name || adminUser.name || adminUser.email || 'Admin';

    // Update (2026-12): Preserve application fee receipt & remarks alongside decision
    const officeFeeReceived =
      safeBody.office_application_fee_received ??
      safeBody.application_fee_received ??
      null;
    const officeRemarks = safeBody.office_remarks ?? null;

    await client.query(
      `
      INSERT INTO public.student_office_reviews (
        student_id,
        application_fee_received,
        reviewed_by,
        decision,
        decision_date,
        remarks,
        updated_at,
        updated_by_user_id
      )
      VALUES ($1, $2, $3, $4, CURRENT_DATE, $5, NOW(), $6)
      ON CONFLICT (student_id) DO UPDATE SET
        application_fee_received = COALESCE(EXCLUDED.application_fee_received, student_office_reviews.application_fee_received),
        reviewed_by = EXCLUDED.reviewed_by,
        decision = EXCLUDED.decision,
        decision_date = COALESCE(student_office_reviews.decision_date, CURRENT_DATE),
        remarks = COALESCE(EXCLUDED.remarks, student_office_reviews.remarks),
        updated_at = NOW(),
        updated_by_user_id = EXCLUDED.updated_by_user_id
      `,
      [studentId, officeFeeReceived, reviewerName, normalizedDecision, officeRemarks, actorId]
    );

    const statusChanged =
      resolvedStatusId &&
      Number(resolvedStatusId) !== Number(existing.admission_status_id);
    const rollChanged = nextRollNo !== previousRollNo;

    if (statusChanged || batchChanged || courseChanged || rollChanged) {
      const resolvedBatchLabel =
        resolvedBatchRow?.batch_name || resolvedBatchRow?.batch_code || '';
      const remarkParts = [
        `Course #${resolvedCourseId ?? '-'}`,
        resolvedBatchId
          ? `Batch #${resolvedBatchId}${resolvedBatchLabel ? ` (${resolvedBatchLabel})` : ''}`
          : 'Batch: None',
        `Decision: ${normalizedDecision}`,
      ];
      if (rollChanged) {
        remarkParts.push(`Roll: ${previousRollNo || '—'} -> ${nextRollNo || '—'}`);
      }

      await client.query(
        `
        INSERT INTO public.student_status_history (
          student_id,
          from_status_id,
          to_status_id,
          changed_by,
          remarks
        )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [
          studentId,
          existing.admission_status_id || null,
          resolvedStatusId || existing.admission_status_id || null,
          reviewerName,
          remarkParts.join(', '),
        ]
      );
    }

    const updatedRes = await client.query(
      `
      SELECT
        s.*,
        COALESCE(c.course_name, c.track_key) AS course,
        c.track_key,
        COALESCE(b.batch_name, b.batch_code) AS batch,
        b.batch_code,
        b.status AS batch_status,
        st.code AS admission_status_code,
        st.label_en AS admission_status_en,
        st.label_te AS admission_status_te,
        r.application_fee_received AS office_application_fee_received,
        r.decision AS office_decision,
        r.reviewed_by AS office_reviewed_by,
        r.decision_date AS office_decision_date,
        r.remarks AS office_remarks
      FROM public.students s
      LEFT JOIN public.courses c ON c.id = s.course_id
      LEFT JOIN public.batches b ON b.id = s.batch_id
      LEFT JOIN public.admission_statuses st ON st.id = s.admission_status_id
      LEFT JOIN public.student_office_reviews r ON r.student_id = s.id
      WHERE s.id = $1
        AND s.deleted_at IS NULL
      LIMIT 1
      `,
      [studentId]
    );

    await client.query('COMMIT');

    const student = updatedRes.rows[0];
    sendJson(res, 200, { success: true, student, data: student });
    return true;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('PUT /api/students/:id/admit error:', err);
    sendJson(res, 500, {
      error: err?.message || 'Failed to update student admission/batch.',
    });
    return true;
  } finally {
    client.release();
  }
}

module.exports = {
  handleStudentAdmitRoute,
};