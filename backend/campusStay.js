/**
 * ============================================================================
 * @file backend/campusStay.js
 * @description Campus Accommodation & stay schedule endpoints (`GET` and `PUT`
 * on `/api/student-stays/:studentId`).
 *
 * Updates in this revision:
 *  - Enforces strict positive-integer ID parsing (`parsePositiveId`).
 *  - Blocks write operations (`requireWritable: true`) when a student profile is
 *    locked in read-only mode (`is_read_only = TRUE`) or lacks portal access.
 *  - Validates arrival and departure timestamps before comparing durations.
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

/**
 * Parses a positive safe integer ID from a route segment.
 *
 * @param {string|undefined} rawId - Raw path ID string.
 * @returns {number|null}
 */
const parsePositiveId = (rawId) => {
  if (!rawId || !/^\d+$/.test(String(rawId).trim())) return null;
  const parsed = Number(rawId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

/**
 * Checks whether the caller may read or modify a student's campus stay record.
 *
 * @param {object} authorizedUser - Decoded JWT payload.
 * @param {number} studentId - Target student ID.
 * @param {{ requireWritable?: boolean }} [options] - Write-lock options.
 * @returns {Promise<boolean>}
 */
const canAccessStudentStay = async (authorizedUser, studentId, { requireWritable = false } = {}) => {
  if (['admin', 'faculty'].includes(authorizedUser.role)) {
    return true;
  }
  if (authorizedUser.role === 'student') {
    const res = await pool.query(
      `SELECT s.id, s.is_batch_admitted, s.created_by_user_id, s.email,
              COALESCE(st.can_access_portal, TRUE) AS can_access_portal,
              COALESCE(st.is_read_only, FALSE) AS is_read_only,
              st.code AS status_code
       FROM students s
       LEFT JOIN public.admission_statuses st ON st.id = s.admission_status_id
       WHERE s.id = $1
       LIMIT 1`,
      [studentId]
    );
    if (res.rows.length === 0) return false;
    const stu = res.rows[0];
    if (!stu.can_access_portal || stu.status_code === 'ON_HOLD') return false;
    if (requireWritable && stu.is_read_only) return false;

    const isOwner =
      (stu.created_by_user_id && Number(stu.created_by_user_id) === Number(authorizedUser.userId)) ||
      (authorizedUser.email &&
        String(stu.email || '').trim().toLowerCase() ===
          String(authorizedUser.email).trim().toLowerCase());
    return Boolean(isOwner && stu.is_batch_admitted);
  }
  return false;
};

/**
 * Handles `/api/student-stays/:studentId` routes.
 *
 * @param {object} req - Node HTTP request.
 * @param {object} res - Node HTTP response.
 * @param {URL} url - Parsed request URL.
 * @param {Function} parseBody - JSON body parser helper.
 * @returns {Promise<boolean>} True if handled.
 */
const handleCampusStayRoutes = async (req, res, url, parseBody) => {
  // Get student stay record
  if (url.pathname.startsWith('/api/student-stays/') && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = parsePositiveId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentStay(authorized, studentId, { requireWritable: false });
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Access denied for this student stay record' }));
      return true;
    }

    const result = await pool.query(
      `SELECT student_id, stay_start_date_time, stay_end_date_time,
              family_parents, sons_count, daughters_count, brothers_count, sisters_count,
              stay_notes, updated_at
       FROM student_stays
       WHERE student_id = $1`,
      [studentId]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows[0] || null));
    return true;
  }

  // Create or update student stay record
  if (url.pathname.startsWith('/api/student-stays/') && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = parsePositiveId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentStay(authorized, studentId, { requireWritable: true });
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Only Admin, Faculty, or an active batch-admitted student owner can update stay records.',
        })
      );
      return true;
    }

    const {
      stay_start_date_time,
      stay_end_date_time,
      family_parents,
      sons_count,
      daughters_count,
      brothers_count,
      sisters_count,
      stay_notes,
    } = await parseBody(req);

    if (stay_start_date_time && stay_end_date_time) {
      const startMs = new Date(stay_start_date_time).getTime();
      const endMs = new Date(stay_end_date_time).getTime();
      const diffMs = endMs - startMs;
      if (Number.isNaN(startMs) || Number.isNaN(endMs) || diffMs < 2 * 60 * 60 * 1000) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Departure Date & Time must be at least 2 hours after Arrival Date & Time.',
          })
        );
        return true;
      }
    }

    const clampCount = (val) => Math.max(0, Math.floor(Number(val) || 0));

    const upsertResult = await pool.query(
      `INSERT INTO student_stays (
         student_id, stay_start_date_time, stay_end_date_time,
         family_parents, sons_count, daughters_count, brothers_count, sisters_count,
         stay_notes, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id)
       DO UPDATE SET
         stay_start_date_time = EXCLUDED.stay_start_date_time,
         stay_end_date_time = EXCLUDED.stay_end_date_time,
         family_parents = EXCLUDED.family_parents,
         sons_count = EXCLUDED.sons_count,
         daughters_count = EXCLUDED.daughters_count,
         brothers_count = EXCLUDED.brothers_count,
         sisters_count = EXCLUDED.sisters_count,
         stay_notes = EXCLUDED.stay_notes,
         updated_at = CURRENT_TIMESTAMP
       RETURNING student_id, stay_start_date_time, stay_end_date_time,
                 family_parents, sons_count, daughters_count, brothers_count, sisters_count,
                 stay_notes, updated_at`,
      [
        studentId,
        stay_start_date_time || null,
        stay_end_date_time || null,
        String(family_parents || '').trim(),
        clampCount(sons_count),
        clampCount(daughters_count),
        clampCount(brothers_count),
        clampCount(sisters_count),
        String(stay_notes || '').trim(),
      ]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(upsertResult.rows[0]));
    return true;
  }

  return false;
};

module.exports = {
  handleCampusStayRoutes,
};