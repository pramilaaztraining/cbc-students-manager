/**
 * ============================================================================
 * @file backend/curriculum.js
 * @description Master Curriculum API (`GET /api/curriculum` & `/api/curriculum/catalog`)
 *              - Reads strictly from PostgreSQL master curriculum tables:
 *                  1. `public.courses`
 *                  2. `public.course_sections`
 *                  3. `public.course_subjects`
 *              - Eliminates hardcoded course fallbacks so active rows in
 *                PostgreSQL are the single source of truth.
 *              - Expands shared tracks (`dth_bth`, `mdiv_mth`) into individual
 *                UI tracks (`dth`, `bth`, `mdiv`, `mth`) when present in Postgres
 *                and deduplicates subjects by `(track_key, subject_name)` so
 *                duplicate subject names never appear in the portal.
 * ============================================================================
 */

const { pool } = require('./db');

const INDIVIDUAL_TRACK_METADATA = [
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

/**
 * Identifies combined curriculum track keys stored in `public.courses`.
 *
 * @param {string} trackKey
 * @returns {boolean}
 */
function isCombinedTrackKey(trackKey) {
  const key = String(trackKey || '').trim().toLowerCase();
  return key === 'dth_bth' || key === 'mdiv_mth' || key.includes('&');
}

/**
 * Resolves all candidate PostgreSQL `track_key` values that apply to an individual UI course.
 *
 * @param {string} trackKey
 * @returns {string[]}
 */
function resolveEquivalentTrackKeys(trackKey) {
  const key = String(trackKey || '').trim().toLowerCase();
  if (key === 'dth' || key === 'bth') return [key, 'dth_bth'];
  if (key === 'mdiv' || key === 'mth') return [key, 'mdiv_mth'];
  return [key];
}

/**
 * Handles `GET /api/curriculum` and `GET /api/curriculum/catalog` strictly from PostgreSQL.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {URL} url
 * @returns {Promise<boolean>}
 */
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
    // Query strictly from the 3 master curriculum tables + active BTC batches in PostgreSQL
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

    // 1. Build segregated individual courses strictly from active PostgreSQL `public.courses` rows
    const courses = [];
    const includedTrackKeys = new Set();

    INDIVIDUAL_TRACK_METADATA.forEach((meta) => {
      const candidateKeys = resolveEquivalentTrackKeys(meta.track_key);
      const dbMatch = dbCourses.find(
        (row) =>
          candidateKeys.includes(String(row.track_key || '').trim().toLowerCase()) ||
          String(row.course_name || '').trim().toLowerCase() === meta.course_name.toLowerCase()
      );

      if (dbMatch) {
        includedTrackKeys.add(meta.track_key);
        courses.push({
          id: dbMatch.id,
          track_key: meta.track_key,
          course_name: meta.course_name,
          title: meta.title,
          subtitle: dbMatch.subtitle || '',
          course_aliases: Array.isArray(dbMatch.course_aliases)
            ? dbMatch.course_aliases
            : meta.aliases,
          display_order: meta.display_order,
          is_active: true,
        });
      }
    });

    // Include any additional custom individual courses added directly in `public.courses`
    dbCourses
      .filter((row) => !isCombinedTrackKey(row.track_key))
      .forEach((row) => {
        const tk = String(row.track_key || '').trim().toLowerCase();
        if (tk && !includedTrackKeys.has(tk)) {
          includedTrackKeys.add(tk);
          courses.push(row);
        }
      });

    courses.sort((a, b) => (a.display_order || 99) - (b.display_order || 99));

    // 2. Map sections from `public.course_sections` to each individual course `track_key`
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

    // 3. Map & deduplicate subjects from `public.course_subjects` by (track_key + subject_name)
    const subjects = [];
    const seenSubjectKeys = new Set();

    courses.forEach((course) => {
      const candidateKeys = resolveEquivalentTrackKeys(course.track_key);
      candidateKeys.forEach((candKey) => {
        dbSubjects
          .filter(
            (sub) => String(sub.track_key || '').trim().toLowerCase() === candKey
          )
          .forEach((sub) => {
            const normalizedSubjectName = String(sub.subject_name || '').trim().toLowerCase();
            const dedupeKey = `${course.track_key}:${normalizedSubjectName}`;
            if (seenSubjectKeys.has(dedupeKey)) return;
            seenSubjectKeys.add(dedupeKey);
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