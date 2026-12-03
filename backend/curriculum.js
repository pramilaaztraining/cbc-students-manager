/**
 * @file backend/curriculum.js
 * @description Serves the full PostgreSQL curriculum hierarchy (`GET /api/curriculum`)
 * and resolves incoming subject names/aliases to canonical DB subject names.
 */

const { pool } = require('./db');

/**
 * Resolves any incoming subject_key, subject_name, or alias to the canonical
 * `subject_name` stored in `public.course_subjects` (falls back to trimmed input).
 *
 * @param {string} rawSubject
 * @returns {Promise<string>}
 */
const resolveCanonicalSubjectName = async (rawSubject) => {
  const cleaned = String(rawSubject || '').trim();
  if (!cleaned) return '';

  const res = await pool.query(
    `SELECT subject_name
     FROM public.course_subjects
     WHERE is_active = TRUE
       AND (
         LOWER(TRIM(subject_name)) = LOWER($1)
         OR LOWER(TRIM(subject_key)) = LOWER($1)
         OR EXISTS (
           SELECT 1
           FROM unnest(aliases) AS a
           WHERE LOWER(TRIM(a)) = LOWER($1)
         )
       )
     ORDER BY display_order ASC
     LIMIT 1`,
    [cleaned]
  );

  return res.rows.length > 0 ? res.rows[0].subject_name : cleaned;
};

/**
 * HTTP route handler for `/api/curriculum`.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {URL} url
 * @returns {Promise<boolean>}
 */
const handleCurriculumRoutes = async (req, res, url) => {
  if (url.pathname === '/api/curriculum' && req.method === 'GET') {
    const [coursesRes, sectionsRes, subjectsRes] = await Promise.all([
      pool.query(
        `SELECT id, track_key, course_name, title, subtitle, course_aliases, display_order
         FROM public.courses
         WHERE is_active = TRUE
         ORDER BY display_order ASC`
      ),
      pool.query(
        `SELECT id, track_key, section_key, badge_code, label, telugu_label, display_order
         FROM public.course_sections
         ORDER BY track_key ASC, display_order ASC`
      ),
      pool.query(
        `SELECT id, track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order
         FROM public.course_subjects
         WHERE is_active = TRUE
         ORDER BY track_key ASC, display_order ASC`
      ),
    ]);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        courses: coursesRes.rows,
        sections: sectionsRes.rows,
        subjects: subjectsRes.rows,
      })
    );
    return true;
  }

  return false;
};

module.exports = {
  handleCurriculumRoutes,
  resolveCanonicalSubjectName,
};