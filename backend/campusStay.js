const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const canAccessStudentStay = async (authorizedUser, studentId) => {
  if (['admin', 'faculty'].includes(authorizedUser.role)) {
    return true;
  }
  if (authorizedUser.role === 'student') {
    const res = await pool.query(
      `SELECT id, is_batch_admitted, created_by_user_id, email
       FROM students
       WHERE id = $1
       LIMIT 1`,
      [studentId]
    );
    if (res.rows.length === 0) return false;
    const stu = res.rows[0];
    const isOwner =
      (stu.created_by_user_id && Number(stu.created_by_user_id) === Number(authorizedUser.userId)) ||
      (authorizedUser.email &&
        String(stu.email || '').trim().toLowerCase() ===
          String(authorizedUser.email).trim().toLowerCase());
    return Boolean(isOwner && stu.is_batch_admitted);
  }
  return false;
};

const handleCampusStayRoutes = async (req, res, url, parseBody) => {
  // Get student stay record
  if (url.pathname.startsWith('/api/student-stays/') && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentStay(authorized, studentId);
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

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const allowed = await canAccessStudentStay(authorized, studentId);
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Only Admin, Faculty, or batch-admitted student owners can update stay records.',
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
      const diffMs = new Date(stay_end_date_time) - new Date(stay_start_date_time);
      if (Number.isNaN(diffMs) || diffMs < 2 * 60 * 60 * 1000) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Departure Date & Time must be at least 2 hours after Arrival Date & Time.',
          })
        );
        return true;
      }
    }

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
        family_parents || '',
        Number(sons_count) || 0,
        Number(daughters_count) || 0,
        Number(brothers_count) || 0,
        Number(sisters_count) || 0,
        stay_notes || '',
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