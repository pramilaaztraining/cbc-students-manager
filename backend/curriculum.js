/**
 * ============================================================================
 * @file backend/curriculum.js
 * @description Backend curriculum route handler for CBC Student Manager & Exam
 *              Portal. Serves normalized courses, sections, deduplicated
 *              subjects, and active BTC batches from PostgreSQL.
 * ============================================================================
 */

const { pool } = require('./db');

const normalizeCourseKey = (value) => {
  const cleaned = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!cleaned) return '';
  if (
    cleaned === 'm_div_m_min' ||
    cleaned === 'm_min_m_div' ||
    cleaned === 'mdiv_mmin' ||
    cleaned === 'mmin_mdiv' ||
    cleaned === 'mdiv' ||
    cleaned === 'mmin'
  ) {
    return 'mdiv_mmin';
  }
  return cleaned.replace(/_/g, '');
};

const sendJson = (res, statusCode, payload) => {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload);
    return;
  }
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
};

const safeQuery = async (sql, fallbackRows = []) => {
  try {
    return await pool.query(sql);
  } catch (err) {
    if (err?.code === '42P01' || err?.code === '42703') {
      console.warn(`Curriculum query fallback (${err.code}): ${err.message}`);
      return { rows: fallbackRows };
    }
    throw err;
  }
};

async function handleCurriculumRoutes(req, res, url) {
  if (url.pathname !== '/api/curriculum' || req.method !== 'GET') {
    return false;
  }

  try {
    const [coursesRes, sectionsRes, subjectsRes, batchesRes] = await Promise.all([
      safeQuery(`
        SELECT
          id,
          track_key,
          course_name,
          title,
          subtitle,
          course_aliases,
          display_order,
          is_active
        FROM public.courses
        WHERE COALESCE(is_active, TRUE) = TRUE
        ORDER BY COALESCE(display_order, id) ASC, id ASC
      `),
      safeQuery(`
        SELECT
          id,
          track_key,
          section_key,
          badge_code,
          label,
          telugu_label,
          display_order
        FROM public.course_sections
        ORDER BY COALESCE(display_order, id) ASC, id ASC
      `),
      safeQuery(`
        SELECT
          id,
          track_key,
          section_key,
          subject_key,
          subject_name,
          semester,
          credit_hours,
          aliases,
          display_order,
          is_active
        FROM public.course_subjects
        WHERE COALESCE(is_active, TRUE) = TRUE
        ORDER BY COALESCE(display_order, id) ASC, id ASC
      `),
      safeQuery(`
        SELECT
          b.id,
          b.course_id,
          c.track_key,
          c.course_name,
          b.batch_name,
          b.batch_code,
          b.status,
          b.is_active,
          b.is_closed
        FROM public.batches b
        LEFT JOIN public.courses c ON c.id = b.course_id
        ORDER BY b.id ASC
      `),
    ]);

    const courses = coursesRes.rows.map((row) => {
      const trackKey = normalizeCourseKey(row.track_key || row.course_name);
      const courseCode = row.course_name || trackKey.toUpperCase();
      return {
        ...row,
        code: courseCode,
        course_code: courseCode,
        track_key: trackKey,
        has_batches: trackKey === 'btc',
      };
    });

    const courseByTrack = new Map(courses.map((c) => [c.track_key, c]));

    const sections = sectionsRes.rows.map((row) => {
      const trackKey = normalizeCourseKey(row.track_key);
      const courseObj = courseByTrack.get(trackKey);
      return {
        ...row,
        course_id: courseObj?.id ?? null,
        course: courseObj?.course_name || trackKey.toUpperCase(),
        course_code: courseObj?.course_name || trackKey.toUpperCase(),
        track_key: trackKey,
      };
    });

    const subjects = subjectsRes.rows.map((row) => {
      const trackKey = normalizeCourseKey(row.track_key);
      const courseObj = courseByTrack.get(trackKey);
      return {
        ...row,
        course_id: courseObj?.id ?? null,
        course: courseObj?.course_name || trackKey.toUpperCase(),
        course_code: courseObj?.course_name || trackKey.toUpperCase(),
        track_key: trackKey,
      };
    });

    const batches = batchesRes.rows.map((row) => {
      const trackKey = normalizeCourseKey(row.track_key || row.course_name);
      const courseCode = row.course_name || trackKey.toUpperCase();
      return {
        ...row,
        course: courseCode,
        course_code: courseCode,
        track_key: trackKey,
        batch: row.batch_name || row.batch_code || '',
      };
    });

    const btcBatches = batches
      .filter((b) => {
        const isBtc = normalizeCourseKey(b.track_key || b.course_code) === 'btc';
        const status = String(b.status || '').trim().toLowerCase();
        const active =
          b.is_active !== false &&
          !b.is_closed &&
          status !== 'closed' &&
          status !== 'inactive';
        return isBtc && active && Boolean(b.batch_name || b.batch_code);
      })
      .map((b) => b.batch_name || b.batch_code);

    sendJson(res, 200, {
      courses,
      sections,
      subjects,
      batches,
      btcBatches,
    });
    return true;
  } catch (err) {
    console.error('GET /api/curriculum error:', err);
    sendJson(res, 500, {
      error: err.message || 'Failed to load curriculum',
      code: err.code || 'CURRICULUM_QUERY_ERROR',
    });
    return true;
  }
}

module.exports = { handleCurriculumRoutes };