const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const handleAcademicEvaluationRoutes = async (req, res, url, parseBody) => {
  // Get academic evaluations for a student (Admin & Faculty)
  if (url.pathname.startsWith('/api/academic-evaluations/') && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const result = await pool.query(
      `SELECT id, title_prefix, first_name, last_name, course, batch, evaluations
       FROM students
       WHERE id = $1`,
      [studentId]
    );

    if (result.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows[0]));
    return true;
  }

  // Save/Update academic evaluations array for a student (Admin & Faculty)
  if (url.pathname.startsWith('/api/academic-evaluations/') && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const { evaluations } = await parseBody(req);
    if (!Array.isArray(evaluations)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Evaluations must be an array' }));
      return true;
    }

    const result = await pool.query(
      `UPDATE students
       SET evaluations = $1::jsonb
       WHERE id = $2
       RETURNING id, title_prefix, first_name, last_name, course, batch, evaluations`,
      [JSON.stringify(evaluations), studentId]
    );

    if (result.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows[0]));
    return true;
  }

  return false;
};

module.exports = {
  handleAcademicEvaluationRoutes,
};