/**
 * ============================================================================
 * @file backend/curriculum.js
 * @description Curriculum, course track, section, subject, and optional
 *              semester / academic-year metadata routes for CBC Manager.
 *
 *              - Avoids repeating `42P01` console warnings when optional
 *                tables (`public.semesters`, `public.academic_years`) are not
 *                present in the PostgreSQL database.
 *              - Works with native Node `http` (`url` + `parseBody`) as well
 *                as Express-style `req.query` callers.
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

let loggedMissingSemestersTable = false;
let loggedMissingAcademicYearsTable = false;

function logOptionalTableFallback(tableName, err) {
  if (!err || err.code !== '42P01') {
    console.error(`Curriculum query fallback (${tableName}):`, err);
    return;
  }

  if (tableName === 'public.semesters' && !loggedMissingSemestersTable) {
    loggedMissingSemestersTable = true;
    console.warn(
      'Curriculum query fallback (42P01): relation "public.semesters" does not exist; using course_sections mapping (suppressing repeats).'
    );
    return;
  }

  if (tableName === 'public.academic_years' && !loggedMissingAcademicYearsTable) {
    loggedMissingAcademicYearsTable = true;
    console.warn(
      'Curriculum query fallback (42P01): relation "public.academic_years" does not exist; using default academic year metadata (suppressing repeats).'
    );
  }
}

function resolveTrackKey(courseOrTrack) {
  const compact = String(courseOrTrack || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  if (!compact) return '';
  if (compact === 'BTC' || compact.includes('BIBLETRAINING')) return 'btc';
  if (['DTH', 'DTHBTH'].includes(compact)) return 'dth';
  if (compact === 'BTH') return 'bth';
  if (compact === 'MTH') return 'mth';
  if (['MMIN', 'MDIV', 'MMINMDIV', 'MDIVMMIN'].includes(compact)) {
    return 'mdiv_mmin';
  }
  return compact.toLowerCase();
}

function deriveSemesterNumber(sectionKey, semesterLabel) {
  const sec = String(sectionKey || '').trim().toLowerCase();
  if (sec === 'y1_s1') return 1;
  if (sec === 'y1_s2') return 2;
  if (sec === 'y2_s1') return 3;
  if (sec === 'y2_s2') return 4;

  const match = String(semesterLabel || '').match(/(\d+)/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

function writeJson(res, statusCode, payload) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  if (!res.headersSent) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    });
  }
  res.end(JSON.stringify(payload));
}

async function fetchOptionalSemesters() {
  try {
    const result = await pool.query(`
      SELECT id, semester_number, label, is_active
      FROM public.semesters
      ORDER BY semester_number ASC, id ASC
    `);
    return result.rows || [];
  } catch (err) {
    logOptionalTableFallback('public.semesters', err);
    return [
      { id: 1, semester_number: 1, label: 'Semester 1', is_active: true },
      { id: 2, semester_number: 2, label: 'Semester 2', is_active: true },
      { id: 3, semester_number: 3, label: 'Semester 3', is_active: true },
      { id: 4, semester_number: 4, label: 'Semester 4', is_active: true },
    ];
  }
}

async function fetchOptionalAcademicYears() {
  try {
    const result = await pool.query(`
      SELECT id, code, label, is_current
      FROM public.academic_years
      ORDER BY id DESC
    `);
    return result.rows || [];
  } catch (err) {
    logOptionalTableFallback('public.academic_years', err);
    return [
      { id: 1, code: '2026-27', label: '2026-27', is_current: true },
    ];
  }
}

async function handleCurriculumRoutes(req, res, url) {
  if (req.method !== 'GET') return false;

  const isCurriculumRoot = url.pathname === '/api/curriculum';
  const isCourseCurriculum = url.pathname === '/api/course-curriculum';
  const isTracksRoute = url.pathname === '/api/curriculum/tracks';
  const isSemestersRoute = url.pathname === '/api/curriculum/semesters';
  const isAcademicYearsRoute = url.pathname === '/api/curriculum/academic-years';

  if (
    !isCurriculumRoot &&
    !isCourseCurriculum &&
    !isTracksRoute &&
    !isSemestersRoute &&
    !isAcademicYearsRoute
  ) {
    return false;
  }

  const authorized = authorizeRoles(
    req,
    res,
    'admin',
    'faculty',
    'student',
    'anonymous'
  );
  if (!authorized) return true;

  try {
    if (isSemestersRoute) {
      const semesters = await fetchOptionalSemesters();
      writeJson(res, 200, { success: true, semesters });
      return true;
    }

    if (isAcademicYearsRoute) {
      const academicYears = await fetchOptionalAcademicYears();
      writeJson(res, 200, { success: true, academicYears });
      return true;
    }

    const coursesRes = await pool.query(`
      SELECT
        id,
        track_key,
        course_name,
        title,
        subtitle,
        display_order,
        COALESCE(is_active, TRUE) AS is_active
      FROM public.courses
      WHERE COALESCE(is_active, TRUE) = TRUE
      ORDER BY display_order ASC, id ASC
    `);

    if (isTracksRoute) {
      writeJson(res, 200, {
        success: true,
        courses: coursesRes.rows || [],
      });
      return true;
    }

    const rawCourse =
      url.searchParams.get('course') || url.searchParams.get('track') || '';
    const trackFilter = resolveTrackKey(rawCourse);

    const sectionsParams = [];
    let sectionsWhere = 'WHERE 1=1';
    if (trackFilter) {
      sectionsParams.push(trackFilter);
      sectionsWhere += ' AND LOWER(TRIM(sec.track_key)) = $1';
    }

    const sectionsRes = await pool.query(
      `
      SELECT
        sec.id,
        sec.track_key,
        sec.section_key,
        sec.badge_code,
        sec.label,
        sec.telugu_label,
        sec.display_order
      FROM public.course_sections sec
      ${sectionsWhere}
      ORDER BY sec.track_key ASC, sec.display_order ASC, sec.id ASC
      `,
      sectionsParams
    );

    const subjectsParams = [];
    let subjectsWhere =
      'WHERE COALESCE(cs.is_active, TRUE) = TRUE AND cs.deleted_at IS NULL';
    if (trackFilter) {
      subjectsParams.push(trackFilter);
      subjectsWhere += ' AND LOWER(TRIM(cs.track_key)) = $1';
    }

    const subjectsRes = await pool.query(
      `
      SELECT
        cs.id,
        COALESCE(c.course_name, cs.track_key) AS course,
        cs.track_key,
        cs.section_key,
        sec.label AS section_label,
        cs.subject_key,
        cs.subject_name,
        cs.semester,
        cs.credit_hours,
        cs.display_order
      FROM public.course_subjects cs
      LEFT JOIN public.courses c ON c.track_key = cs.track_key
      LEFT JOIN public.course_sections sec
        ON sec.track_key = cs.track_key
       AND sec.section_key = cs.section_key
      ${subjectsWhere}
      ORDER BY cs.track_key ASC, cs.display_order ASC, cs.id ASC
      `,
      subjectsParams
    );

    const subjects = (subjectsRes.rows || []).map((row) => ({
      ...row,
      semester_number: deriveSemesterNumber(row.section_key, row.semester),
      is_free_course: row.track_key === 'btc',
    }));

    if (isCourseCurriculum) {
      writeJson(res, 200, {
        success: true,
        course: rawCourse || null,
        track_key: trackFilter || null,
        subjects,
      });
      return true;
    }

    const [semesters, academicYears] = await Promise.all([
      fetchOptionalSemesters(),
      fetchOptionalAcademicYears(),
    ]);

    writeJson(res, 200, {
      success: true,
      courses: coursesRes.rows || [],
      sections: sectionsRes.rows || [],
      subjects,
      semesters,
      academicYears,
    });
    return true;
  } catch (err) {
    console.error('handleCurriculumRoutes error:', err);
    writeJson(res, 500, {
      success: false,
      error: 'Failed to load curriculum data.',
    });
    return true;
  }
}

module.exports = {
  handleCurriculumRoutes,
  resolveTrackKey,
  deriveSemesterNumber,
};