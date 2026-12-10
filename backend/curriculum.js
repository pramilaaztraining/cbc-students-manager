/**
 * ============================================================================
 * @file backend/curriculum.js
 * @description Single source of truth on the backend for curriculum hierarchy
 *              (`GET /api/curriculum`, with `/api/curriculum/catalog` routed
 *              to the same payload) and subject name/alias resolution.
 * ============================================================================
 */

const { pool } = require('./db');

const CLOSED_BATCH_REGEX = /^batch\s*([1-7])$/i;

const isClosedBatchLabel = (label) => {
  const m = String(label || '').trim().match(CLOSED_BATCH_REGEX);
  return Boolean(m && Number(m[1]) >= 1 && Number(m[1]) <= 7);
};

/**
 * Resolves any incoming subject_key, subject_name, or alias to the canonical
 * `subject_name` stored in `public.course_subjects`.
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
           FROM unnest(COALESCE(aliases, ARRAY[]::text[])) AS a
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
 * Loads normalized courses, sections, subjects, and active batches from DB.
 */
const loadCurriculumPayload = async () => {
  const [coursesRes, sectionsRes, subjectsRes, batchesTableRes] = await Promise.all([
    pool.query(
      `SELECT id, track_key, course_name, title, subtitle, course_aliases, display_order, is_active
       FROM public.courses
       WHERE COALESCE(is_active, TRUE) = TRUE
       ORDER BY display_order ASC, id ASC`
    ),
    pool.query(
      `SELECT id, track_key, section_key, badge_code, label, telugu_label, display_order
       FROM public.course_sections
       ORDER BY track_key ASC, display_order ASC, id ASC`
    ),
    pool.query(
      `SELECT id, track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active
       FROM public.course_subjects
       WHERE COALESCE(is_active, TRUE) = TRUE
       ORDER BY track_key ASC, display_order ASC, id ASC`
    ),
    pool.query(`SELECT to_regclass('public.batches') AS table_name`),
  ]);

  let batches = [];
  if (batchesTableRes.rows?.[0]?.table_name) {
    const batchRes = await pool.query(
      `SELECT id, batch_code, batch_name, course_code, status
       FROM public.batches
       WHERE LOWER(COALESCE(status, 'active')) <> 'closed'
       ORDER BY id ASC`
    );
    batches = batchRes.rows.filter(
      (b) => !isClosedBatchLabel(b.batch_name || b.batch_code)
    );
  }

  const trackToCourseName = new Map();
  const courses = coursesRes.rows.map((c) => {
    const code = String(c.course_name || c.track_key || '').trim();
    trackToCourseName.set(String(c.track_key || '').trim().toLowerCase(), code);
    return {
      ...c,
      code,
      course_code: code,
      title: String(c.title || code).trim(),
      subtitle: String(c.subtitle || '').trim(),
      aliases: Array.isArray(c.course_aliases) ? c.course_aliases : [],
    };
  });

  const sections = sectionsRes.rows.map((sec) => {
    const tKey = String(sec.track_key || '').trim().toLowerCase();
    const courseCode = trackToCourseName.get(tKey) || sec.track_key;
    return {
      ...sec,
      course_code: courseCode,
      code: String(sec.badge_code || sec.section_key || '').trim(),
      title: String(sec.label || sec.section_key || '').trim(),
      subtitle: String(sec.telugu_label || '').trim(),
    };
  });

  const subjects = subjectsRes.rows.map((sub) => {
    const tKey = String(sub.track_key || '').trim().toLowerCase();
    const courseCode = trackToCourseName.get(tKey) || sub.track_key;
    return {
      ...sub,
      source_table: 'course_subjects',
      course_code: courseCode,
      section_code: String(sub.section_key || '').trim(),
      subject_name: String(sub.subject_name || '').trim(),
      year_semester: String(sub.semester || 'General / All Semesters').trim(),
      credits: sub.credit_hours ?? null,
    };
  });

  return { courses, sections, subjects, batches };
};

/**
 * HTTP route handler for `/api/curriculum` (and legacy alias `/api/curriculum/catalog`).
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {URL} url
 * @returns {Promise<boolean>}
 */
const handleCurriculumRoutes = async (req, res, url) => {
  if (
    (url.pathname === '/api/curriculum' || url.pathname === '/api/curriculum/catalog') &&
    req.method === 'GET'
  ) {
    const payload = await loadCurriculumPayload();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
    return true;
  }

  return false;
};

module.exports = {
  handleCurriculumRoutes,
  resolveCanonicalSubjectName,
};