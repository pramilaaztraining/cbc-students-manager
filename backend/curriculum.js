/**
 * ============================================================================
 * @file backend/curriculum.js
 * @description Master Curriculum API (`GET /api/curriculum` & `/api/curriculum/catalog`)
 *              - Reads strictly from PostgreSQL master curriculum tables:
 *                  1. `public.courses`
 *                  2. `public.course_sections`
 *                  3. `public.course_subjects`
 *              - Supports BTC category sections (`OLD_TESTAMENT`, `NEW_TESTAMENT`,
 *                `LIFE_OF_CHRIST` with `semester = NULL`) and non-BTC Year &
 *                Semester sections (`y1_s1`, `y1_s2`, `y2_s1`, `y2_s2`).
 * ============================================================================
 */

const { pool } = require('./db');

const CANONICAL_COURSES = [
  {
    track_key: 'btc',
    course_name: 'BTC',
    title: 'BTC (Bible Training Course)',
    aliases: ['btc', 'bible training course'],
    display_order: 1,
  },
  {
    track_key: 'dth',
    course_name: 'D.Th',
    title: 'D.Th (Diploma in Theology)',
    aliases: ['d.th', 'dth', 'diploma in theology'],
    display_order: 2,
  },
  {
    track_key: 'bth',
    course_name: 'B.Th',
    title: 'B.Th (Bachelor of Theology)',
    aliases: ['b.th', 'bth', 'bachelor of theology'],
    display_order: 3,
  },
  {
    track_key: 'mdiv',
    course_name: 'M.Min / M.Div',
    title: 'M.Min / M.Div (Master of Ministry / Divinity)',
    aliases: ['m.min / m.div', 'm.min', 'm.div', 'mdiv', 'mmin'],
    display_order: 4,
  },
  {
    track_key: 'mth',
    course_name: 'M.Th',
    title: 'M.Th (Master of Theology)',
    aliases: ['m.th', 'mth', 'master of theology'],
    display_order: 5,
  },
];

function isCombinedTrackKey(trackKey) {
  const key = String(trackKey || '').trim().toLowerCase();
  return key === 'dth_bth' || key === 'mdiv_mth' || key.includes('&');
}

function resolveEquivalentTrackKeys(trackKey) {
  const key = String(trackKey || '').trim().toLowerCase();
  if (key === 'dth' || key === 'bth') return [key, 'dth_bth'];
  if (key === 'mdiv' || key === 'mth') return [key, 'mdiv_mth'];
  return [key];
}

const handleCurriculumRoutes = async (req, res, url) => {
  if (
    url.pathname !== '/api/curriculum' &&
    url.pathname !== '/api/curriculum/catalog'
  ) {
    return false;
  }

  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed. Use GET.' }));
    return true;
  }

  try {
    // Query strictly from the 3 master curriculum tables + active BTC batches
    const [coursesRes, sectionsRes, subjectsRes, batchesRes] = await Promise.all([
      pool.query(`
        SELECT id, track_key, course_name, title, subtitle, course_aliases, display_order, is_active
        FROM public.courses
        WHERE COALESCE(is_active, TRUE) = TRUE
        ORDER BY display_order ASC, id ASC;
      `),
      pool.query(`
        SELECT id, track_key, section_key, badge_code, label, telugu_label, display_order
        FROM public.course_sections
        ORDER BY display_order ASC, id ASC;
      `),
      pool.query(`
        SELECT id, track_key, section_key, subject_key, subject_name, semester,
               credit_hours, aliases, display_order, is_active
        FROM public.course_subjects
        WHERE COALESCE(is_active, TRUE) = TRUE
        ORDER BY display_order ASC, id ASC;
      `),
      pool.query(`
        SELECT DISTINCT TRIM(batch) AS batch
        FROM public.students
        WHERE UPPER(TRIM(course)) = 'BTC'
          AND batch IS NOT NULL
          AND TRIM(batch) <> ''
        ORDER BY batch ASC;
      `),
    ]);

    const dbCourses = coursesRes.rows || [];
    const dbSections = sectionsRes.rows || [];
    const dbSubjects = subjectsRes.rows || [];

    // 1. Build clean segregated individual courses list (excluding combined duplicates)
    const individualDbCourses = dbCourses.filter(
      (c) => !isCombinedTrackKey(c.track_key)
    );

    const coursesByTrack = new Map();
    CANONICAL_COURSES.forEach((canon) => {
      const dbMatch = individualDbCourses.find(
        (row) =>
          String(row.track_key || '').trim().toLowerCase() === canon.track_key ||
          String(row.course_name || '').trim().toLowerCase() ===
            canon.course_name.toLowerCase()
      );
      coursesByTrack.set(canon.track_key, {
        id: dbMatch?.id ?? null,
        track_key: canon.track_key,
        course_name: dbMatch?.course_name || canon.course_name,
        title: dbMatch?.title || canon.title,
        subtitle: dbMatch?.subtitle || '',
        course_aliases: Array.isArray(dbMatch?.course_aliases)
          ? dbMatch.course_aliases
          : canon.aliases,
        display_order: dbMatch?.display_order ?? canon.display_order,
        is_active: true,
      });
    });

    // Include any additional custom individual courses added in `public.courses`
    individualDbCourses.forEach((row) => {
      const tk = String(row.track_key || '').trim().toLowerCase();
      if (tk && !coursesByTrack.has(tk)) {
        coursesByTrack.set(tk, row);
      }
    });

    const courses = Array.from(coursesByTrack.values()).sort(
      (a, b) => (a.display_order || 99) - (b.display_order || 99)
    );

    // 2. Map sections to each individual course `track_key`
    const sections = [];
    const seenSectionPairs = new Set();

    courses.forEach((course) => {
      const candidateKeys = resolveEquivalentTrackKeys(course.track_key);
      candidateKeys.forEach((candKey) => {
        dbSections
          .filter(
            (sec) => String(sec.track_key || '').trim().toLowerCase() === candKey
          )
          .forEach((sec) => {
            const pairKey = `${course.track_key}:${sec.section_key}`;
            if (seenSectionPairs.has(pairKey)) return;
            seenSectionPairs.add(pairKey);
            sections.push({
              ...sec,
              track_key: course.track_key,
              course_name: course.course_name,
            });
          });
      });
    });

    // 3. Map subjects from `public.course_subjects` to each individual course `track_key`
    const subjects = [];
    const seenSubjectPairs = new Set();

    courses.forEach((course) => {
      const candidateKeys = resolveEquivalentTrackKeys(course.track_key);
      candidateKeys.forEach((candKey) => {
        dbSubjects
          .filter(
            (sub) => String(sub.track_key || '').trim().toLowerCase() === candKey
          )
          .forEach((sub) => {
            const pairKey = `${course.track_key}:${sub.section_key}:${sub.subject_key}`;
            if (seenSubjectPairs.has(pairKey)) return;
            seenSubjectPairs.add(pairKey);
            subjects.push({
              ...sub,
              track_key: course.track_key,
              course: course.course_name,
            });
          });
      });
    });

    const btcBatches = batchesRes.rows.map((r) => r.batch);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        courses,
        sections,
        subjects,
        btcBatches,
      })
    );
    return true;
  } catch (err) {
    console.error('Error loading curriculum from PostgreSQL:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: err.message || 'Failed to load curriculum from database.',
      })
    );
    return true;
  }
};

module.exports = { handleCurriculumRoutes };