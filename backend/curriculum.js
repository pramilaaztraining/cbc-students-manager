/**
 * ============================================================================
 * @file backend/curriculum.js
 * @description Master Curriculum API (`GET /api/curriculum` and
 *              `GET /api/curriculum/catalog`).
 *
 *              Reads active courses, year/semester sections, subjects, and
 *              BTC batches from PostgreSQL (`public.courses`,
 *              `public.course_sections`, `public.course_subjects`,
 *              `public.batches`, and `public.students`) without writing to
 *              the database during `GET` reads.
 *
 *              Batch Rule:
 *              Only `btc` uses batches (`has_batches: true`). Non-BTC courses
 *              (`dth`, `bth`, `mdiv_mmin`, `mth`) have `has_batches: false`
 *              and do not use batches.
 * ============================================================================
 */

const { pool } = require('./db');

// Canonical metadata for individual course tracks in `public.courses`
const INDIVIDUAL_TRACK_METADATA = [
  {
    track_key: 'btc',
    course_name: 'BTC',
    title: 'BTC (Bible Training Course)',
    aliases: ['btc', 'bible training course'],
    display_order: 1,
    has_batches: true,
  },
  {
    track_key: 'dth',
    course_name: 'D.Th',
    title: 'D.Th Subjects',
    aliases: ['d.th', 'dth', 'diploma in theology'],
    display_order: 2,
    has_batches: false,
  },
  {
    track_key: 'bth',
    course_name: 'B.Th',
    title: 'B.Th Subjects',
    aliases: ['b.th', 'bth', 'bachelor of theology'],
    display_order: 3,
    has_batches: false,
  },
  {
    track_key: 'mdiv_mmin',
    course_name: 'M.Min / M.Div',
    title: 'M.Min / M.Div Subjects',
    aliases: [
      'm.min / m.div',
      'm.div / m.min',
      'm.min',
      'm.div',
      'mdiv',
      'mmin',
      'mdiv_mmin',
      'mmin_mdiv',
    ],
    display_order: 4,
    has_batches: false,
  },
  {
    track_key: 'mth',
    course_name: 'M.Th',
    title: 'M.Th Subjects',
    aliases: ['m.th', 'mth', 'master of theology'],
    display_order: 5,
    has_batches: false,
  },
];

/**
 * Sends a JSON response safely if HTTP headers have not already been sent.
 *
 * @param {object} res - Node HTTP ServerResponse.
 * @param {number} statusCode - HTTP status code.
 * @param {object} payload - JSON-serializable response body.
 */
const sendJson = (res, statusCode, payload) => {
  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify(payload));
};

/**
 * Normalizes array, JSON array string, or comma-separated string values into
 * trimmed non-empty strings.
 *
 * @param {unknown} rawValue
 * @returns {string[]}
 */
function normalizeStringArray(rawValue) {
  if (Array.isArray(rawValue)) {
    return rawValue.map((v) => String(v || '').trim()).filter(Boolean);
  }
  if (typeof rawValue === 'string' && rawValue.trim()) {
    try {
      const parsed = JSON.parse(rawValue);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v || '').trim()).filter(Boolean);
      }
    } catch {
      return rawValue
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
    }
  }
  return [];
}

/**
 * Resolves legacy or alias `track_key` values stored in `public.course_sections`
 * and `public.course_subjects` to a canonical track key.
 *
 * @param {string} trackKey
 * @returns {string[]}
 */
function resolveCandidateTrackKeys(trackKey) {
  const key = String(trackKey || '').trim().toLowerCase();
  if (key === 'mdiv_mmin') return ['mdiv_mmin', 'mmin_mdiv', 'mdiv', 'mmin'];
  return [key];
}

/**
 * Extracts a numeric batch identifier for natural ascending sort order.
 *
 * @param {string} batchLabel
 * @returns {number}
 */
function extractBatchNumber(batchLabel) {
  const match = String(batchLabel || '').match(/(\d+)/);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

/**
 * Deduplicates and sorts batch labels in ascending numeric order.
 *
 * @param {string[]} batchLabels
 * @returns {string[]}
 */
function sortBatchesAscending(batchLabels) {
  return Array.from(
    new Set(
      (batchLabels || [])
        .map((b) => String(b || '').trim())
        .filter(Boolean)
    )
  ).sort(
    (a, b) =>
      extractBatchNumber(a) - extractBatchNumber(b) ||
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
}

/**
 * Fetches active BTC batches from `public.batches` and distinct batch values on
 * `BTC` records in `public.students`. Non-BTC courses do not use batches.
 *
 * @returns {Promise<string[]>}
 */
async function fetchOrderedBatches() {
  const labels = [];

  try {
    const tableBatches = await pool.query(`
      SELECT batch_name, batch_code
      FROM public.batches
      WHERE COALESCE(is_active, TRUE) = TRUE
      ORDER BY
        COALESCE(NULLIF(regexp_replace(batch_code, '\\D', '', 'g'), '')::INT, id) ASC,
        id ASC;
    `);
    for (const row of tableBatches.rows || []) {
      if (row.batch_name) labels.push(row.batch_name);
    }
  } catch {
    // Allow curriculum load to succeed if `public.batches` is not yet created
  }

  const studentBatches = await pool.query(`
    SELECT DISTINCT TRIM(batch) AS batch
    FROM public.students
    WHERE UPPER(TRIM(COALESCE(course, ''))) = 'BTC'
      AND batch IS NOT NULL
      AND TRIM(batch) <> '';
  `);
  for (const row of studentBatches.rows || []) {
    if (row.batch) labels.push(row.batch);
  }

  return sortBatchesAscending(labels);
}

/**
 * Handles `GET /api/curriculum` and `GET /api/curriculum/catalog` by reading
 * `public.courses`, `public.course_sections`, and `public.course_subjects` and
 * deduplicating subjects per track/key so duplicate `subject_key` rows (such as
 * `dth_y1_s1_1` on `dth`) do not break catalog responses.
 *
 * @param {object} req
 * @param {object} res
 * @param {URL} url
 * @returns {Promise<boolean>} True when the route was matched and handled.
 */
const handleCurriculumRoutes = async (req, res, url) => {
  if (
    url.pathname !== '/api/curriculum' &&
    url.pathname !== '/api/curriculum/catalog'
  ) {
    return false;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed. Use GET.' });
    return true;
  }

  try {
    const [coursesRes, sectionsRes, subjectsRes, orderedBatches] = await Promise.all([
      pool.query(`
        SELECT id, track_key, course_name, title, subtitle, course_aliases, display_order, is_active
        FROM public.courses
        WHERE COALESCE(is_active, TRUE) = TRUE
          AND LOWER(TRIM(track_key)) NOT IN ('mdiv_mth', 'dth_bth')
        ORDER BY display_order ASC, id ASC;
      `),
      pool.query(`
        SELECT id, track_key, section_key, badge_code, label, telugu_label, display_order
        FROM public.course_sections
        WHERE LOWER(TRIM(track_key)) NOT IN ('mdiv_mth', 'dth_bth')
        ORDER BY display_order ASC, id ASC;
      `),
      pool.query(`
        SELECT id, track_key, section_key, subject_key, subject_name, semester,
               credit_hours, aliases, display_order, is_active
        FROM public.course_subjects
        WHERE COALESCE(is_active, TRUE) = TRUE
          AND LOWER(TRIM(track_key)) NOT IN ('mdiv_mth', 'dth_bth')
        ORDER BY display_order ASC, id ASC;
      `),
      fetchOrderedBatches(),
    ]);

    const dbCourses = coursesRes.rows || [];
    const dbSections = sectionsRes.rows || [];
    const dbSubjects = subjectsRes.rows || [];

    const courses = [];
    const includedTrackKeys = new Set();

    // Merge canonical track metadata with matching rows in `public.courses`,
    // `public.course_sections`, and `public.course_subjects`
    INDIVIDUAL_TRACK_METADATA.forEach((meta) => {
      const candidateKeys = resolveCandidateTrackKeys(meta.track_key);
      const dbMatch =
        dbCourses.find(
          (row) => String(row.track_key || '').trim().toLowerCase() === meta.track_key
        ) ||
        dbCourses.find((row) =>
          candidateKeys.includes(String(row.track_key || '').trim().toLowerCase())
        );

      const hasTrackRows =
        Boolean(dbMatch) ||
        dbSections.some((sec) =>
          candidateKeys.includes(String(sec.track_key || '').trim().toLowerCase())
        ) ||
        dbSubjects.some((sub) =>
          candidateKeys.includes(String(sub.track_key || '').trim().toLowerCase())
        );

      if (hasTrackRows) {
        includedTrackKeys.add(meta.track_key);
        const mergedAliases = Array.from(
          new Set([
            ...normalizeStringArray(dbMatch?.course_aliases),
            ...meta.aliases,
          ])
        );

        courses.push({
          id: dbMatch?.id ?? meta.display_order,
          track_key: meta.track_key,
          course_name: meta.course_name,
          title: dbMatch?.title || meta.title,
          subtitle: dbMatch?.subtitle || '',
          course_aliases: mergedAliases,
          display_order: Number.isFinite(Number(dbMatch?.display_order))
            ? Number(dbMatch.display_order)
            : meta.display_order,
          has_batches: meta.track_key === 'btc',
          is_active: true,
        });
      }
    });

    // Include any additional active courses defined in `public.courses`
    dbCourses.forEach((row) => {
      const tk = String(row.track_key || '').trim().toLowerCase();
      if (tk && !includedTrackKeys.has(tk)) {
        includedTrackKeys.add(tk);
        courses.push({
          ...row,
          track_key: tk,
          course_aliases: normalizeStringArray(row.course_aliases),
          display_order: Number.isFinite(Number(row.display_order))
            ? Number(row.display_order)
            : 99,
          has_batches: tk === 'btc',
          is_active: true,
        });
      }
    });

    courses.sort(
      (a, b) => (a.display_order || 99) - (b.display_order || 99) || Number(a.id) - Number(b.id)
    );

    // Normalize section rows to canonical `track_key` and deduplicate `(track_key, section_key)`
    const sections = [];
    const seenSectionPairs = new Set();

    courses.forEach((course) => {
      const keysToCheck = resolveCandidateTrackKeys(course.track_key);
      keysToCheck.forEach((candKey) => {
        dbSections
          .filter(
            (sec) => String(sec.track_key || '').trim().toLowerCase() === candKey
          )
          .forEach((sec) => {
            const pairKey = `${course.track_key}:${String(sec.section_key || '').trim().toLowerCase()}`;
            if (!String(sec.section_key || '').trim() || seenSectionPairs.has(pairKey)) return;
            seenSectionPairs.add(pairKey);
            sections.push({
              ...sec,
              track_key: course.track_key,
              course_name: course.course_name,
            });
          });
      });
    });

    // Normalize subject rows to canonical `track_key` and deduplicate by both
    // `subject_key` and `subject_name` within each track
    const subjects = [];
    const seenSubjectKeys = new Set();

    courses.forEach((course) => {
      const keysToCheck = resolveCandidateTrackKeys(course.track_key);
      keysToCheck.forEach((candKey) => {
        dbSubjects
          .filter(
            (sub) => String(sub.track_key || '').trim().toLowerCase() === candKey
          )
          .forEach((sub) => {
            const rawSubjectKey = String(sub.subject_key || '').trim().toLowerCase();
            const normalizedSubjectName = String(sub.subject_name || '').trim().toLowerCase();
            if (!normalizedSubjectName && !rawSubjectKey) return;

            const nameDedupeKey = normalizedSubjectName
              ? `${course.track_key}:name:${normalizedSubjectName}`
              : null;
            const codeDedupeKey = rawSubjectKey
              ? `${course.track_key}:key:${rawSubjectKey}`
              : null;

            if (
              (nameDedupeKey && seenSubjectKeys.has(nameDedupeKey)) ||
              (codeDedupeKey && seenSubjectKeys.has(codeDedupeKey))
            ) {
              return;
            }

            if (nameDedupeKey) seenSubjectKeys.add(nameDedupeKey);
            if (codeDedupeKey) seenSubjectKeys.add(codeDedupeKey);

            subjects.push({
              ...sub,
              track_key: course.track_key,
              course: course.course_name,
              aliases: normalizeStringArray(sub.aliases),
            });
          });
      });
    });

    sendJson(res, 200, {
      success: true,
      courses,
      sections,
      subjects,
      batches: orderedBatches,
      btcBatches: orderedBatches,
    });
    return true;
  } catch (err) {
    console.error('Error loading curriculum from PostgreSQL:', err);
    sendJson(res, 500, {
      error: err.message || 'Failed to load curriculum from database.',
    });
    return true;
  }
};

module.exports = { handleCurriculumRoutes };