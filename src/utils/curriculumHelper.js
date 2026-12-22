/**
 * ============================================================================
 * @file src/utils/curriculumHelper.js
 * @description Frontend helper for normalizing, reading, filtering, and
 *              grouping courses, sections, and subjects from `/api/curriculum`
 *              (`public.courses`, `public.course_sections`, and
 *              `public.course_subjects`) driven by database metadata.
 *
 *              Batch & Label Rules:
 *              - Batch eligibility is driven strictly by DB course metadata
 *                (`has_batches` boolean on course objects, or `track_key` /
 *                `course_code` matching `btc` when no boolean flag is present).
 *              - `getCourseLabel()` returns `course_name` / `code` by default
 *                and only appends `title` when `{ includeTitle: true }` is passed.
 * ============================================================================
 */

import { apiFetch } from './api';

/**
 * Normalizes a course label, code, or track identifier into a canonical
 * lowercase key for comparison/grouping without hardcoding catalog rows.
 *
 * @param {string} val - Course name, code, or track string.
 * @returns {string} Canonical lowercase key.
 */
export const normalizeCourseKey = (val) => {
  const cleaned = String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!cleaned) return '';
  if (
    cleaned === 'm_min_m_div' ||
    cleaned === 'm_div_m_min' ||
    cleaned === 'mmin_mdiv' ||
    cleaned === 'mdiv_mmin' ||
    cleaned === 'mmin' ||
    cleaned === 'mdiv'
  ) {
    return 'mdiv_mmin';
  }
  return cleaned.replace(/_/g, '');
};

/**
 * Returns `true` when the course or metadata object is batch-enabled in DB.
 * Strictly honors boolean `has_batches` when provided; otherwise checks
 * normalized `btc` identifier.
 *
 * @param {string|object|null|undefined} courseOrTrack - Course string or object.
 * @returns {boolean}
 */
export const isBtcCourse = (courseOrTrack) => {
  if (!courseOrTrack) return false;
  if (typeof courseOrTrack === 'object') {
    if (typeof courseOrTrack.has_batches === 'boolean') {
      return courseOrTrack.has_batches;
    }
    return isBtcCourse(
      courseOrTrack.code ||
        courseOrTrack.course_name ||
        courseOrTrack.course ||
        courseOrTrack.track_key
    );
  }
  return normalizeCourseKey(courseOrTrack) === 'btc';
};

/**
 * Semantic helper indicating whether a course uses batches.
 *
 * @param {string|object|null|undefined} courseOrTrack - Course string or object.
 * @returns {boolean}
 */
export const courseHasBatches = (courseOrTrack) => isBtcCourse(courseOrTrack);

/**
 * Extracts a clean `course_name` or code from a string or course row.
 *
 * @param {string|object|null|undefined} item - Course string or metadata object.
 * @returns {string}
 */
export const getCourseCode = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return String(
    item.course_name || item.code || item.course_code || item.track_key || ''
  ).trim();
};

/**
 * Builds a display label for a course object using `course_name` / `code` by
 * default; optionally appends `title` when `{ includeTitle: true }` is set.
 *
 * @param {object|string|null|undefined} courseObj - Course object or string.
 * @param {{ includeTitle?: boolean }} [options]
 * @returns {string}
 */
export const getCourseLabel = (courseObj, { includeTitle = false } = {}) => {
  const code = getCourseCode(courseObj);
  if (!code) return '';
  if (!includeTitle || typeof courseObj !== 'object' || !courseObj) {
    return code;
  }
  const title = String(courseObj?.title || '').trim();
  return title && title.toLowerCase() !== code.toLowerCase()
    ? `${code} — ${title}`
    : code;
};

/**
 * Formats the year/semester/section label from a section or subject record.
 *
 * @param {object|null|undefined} row
 * @returns {string}
 */
export const formatYearSemester = (row) => {
  if (!row) return 'General / All Semesters';
  return String(
    row.semester || row.section_label || row.year_semester || 'General / All Semesters'
  ).trim();
};

/**
 * Checks whether a course record matches a selected course name, code, or alias.
 *
 * @param {object} courseObj - Course record from `/api/curriculum`.
 * @param {string} targetValue - Selected course or filter value.
 * @returns {boolean}
 */
export const doesCourseMatch = (courseObj, targetValue) => {
  const target = normalizeCourseKey(targetValue);
  if (!target || target === 'all') return true;

  const aliases = Array.isArray(courseObj?.course_aliases)
    ? courseObj.course_aliases
    : Array.isArray(courseObj?.aliases)
      ? courseObj.aliases
      : [];

  const candidates = [
    courseObj?.track_key,
    courseObj?.course_name,
    courseObj?.code,
    ...aliases,
  ]
    .filter(Boolean)
    .map(normalizeCourseKey);

  if (candidates.includes(target)) return true;

  return candidates.some((c) =>
    c
      .split(/[&,/]/)
      .map((part) => normalizeCourseKey(part))
      .includes(target)
  );
};

/**
 * Fetches courses, sections, subjects, and batches from `/api/curriculum`
 * (read-only against PostgreSQL `public.courses`, `public.course_sections`,
 * `public.course_subjects`, and `public.batches`) and normalizes `has_batches`.
 *
 * @param {Function} [fetcher=apiFetch] - Fetch helper function.
 * @returns {Promise<{ courses: Array, sections: Array, subjects: Array, batches: Array, btcBatches: Array }>}
 */
export const fetchNormalizedCurriculum = async (fetcher = apiFetch) => {
  const callFetcher = typeof fetcher === 'function' ? fetcher : apiFetch;
  const result = await callFetcher('/api/curriculum');

  let data = result;
  if (result && typeof result.json === 'function' && 'ok' in result) {
    if (!result.ok) {
      throw new Error(`Failed to fetch curriculum (${result.status})`);
    }
    data = await result.json();
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Invalid curriculum payload');
  }

  const courses = (Array.isArray(data.courses) ? data.courses : []).map((c) => {
    const code = getCourseCode(c);
    const hasBatches =
      typeof c?.has_batches === 'boolean'
        ? c.has_batches
        : isBtcCourse(c?.track_key || code);
    return {
      ...c,
      code,
      label: getCourseLabel({ ...c, code }),
      has_batches: hasBatches,
    };
  });

  return {
    courses,
    sections: Array.isArray(data.sections) ? data.sections : [],
    subjects: Array.isArray(data.subjects) ? data.subjects : [],
    batches: Array.isArray(data.batches) ? data.batches : [],
    btcBatches: Array.isArray(data.btcBatches) ? data.btcBatches : [],
  };
};

/**
 * Filters section or subject rows by matching `track_key` or `course_code`.
 *
 * @param {Array<object>} items
 * @param {Array<object>} courses
 * @param {string} [courseValue='ALL']
 * @returns {Array<object>}
 */
const filterByCourse = (items = [], courses = [], courseValue = 'ALL') => {
  if (!courseValue || String(courseValue).trim().toUpperCase() === 'ALL') {
    return items;
  }

  const matchedCourses = courses.filter((c) => doesCourseMatch(c, courseValue));
  if (matchedCourses.length > 0) {
    const trackKeys = new Set(
      matchedCourses.map((c) => normalizeCourseKey(c.track_key || c.code))
    );
    return items.filter((item) =>
      trackKeys.has(normalizeCourseKey(item?.track_key || item?.course_code))
    );
  }

  const target = normalizeCourseKey(courseValue);
  return items.filter(
    (item) =>
      normalizeCourseKey(item?.track_key) === target ||
      normalizeCourseKey(item?.course_code) === target
  );
};

/**
 * Returns subjects for a selected course (or all courses when `'ALL'`).
 *
 * @param {Array<object>} [subjects=[]]
 * @param {Array<object>} [courses=[]]
 * @param {string} [courseValue='ALL']
 * @returns {Array<object>}
 */
export const filterSubjectsByCourse = (
  subjects = [],
  courses = [],
  courseValue = 'ALL'
) => filterByCourse(subjects, courses, courseValue);

/**
 * Returns year/semester sections for a selected course.
 *
 * @param {Array<object>} [sections=[]]
 * @param {Array<object>} [courses=[]]
 * @param {string} [courseValue='']
 * @returns {Array<object>}
 */
export const filterSectionsByCourse = (
  sections = [],
  courses = [],
  courseValue = ''
) => {
  if (!courseValue) return [];
  return filterByCourse(sections, courses, courseValue);
};

/**
 * Groups subjects for a selected course by year/semester label.
 *
 * @param {Array<object>} [subjects=[]]
 * @param {Array<object>} [courses=[]]
 * @param {string} [courseValue='ALL']
 * @returns {Record<string, Array<object>>}
 */
export const groupSubjectsBySemester = (
  subjects = [],
  courses = [],
  courseValue = 'ALL'
) => {
  const filtered = filterSubjectsByCourse(subjects, courses, courseValue);
  return filtered.reduce((acc, sub) => {
    const key = formatYearSemester(sub);
    if (!acc[key]) acc[key] = [];
    acc[key].push(sub);
    return acc;
  }, {});
};

/**
 * Builds structured year/semester sections populated with matching subjects for
 * a given course, falling back to semester grouping when section rows are absent.
 *
 * @param {Array<object>} [sections=[]]
 * @param {Array<object>} [subjects=[]]
 * @param {Array<object>} [courses=[]]
 * @param {string} [courseValue='']
 * @returns {Array<object>}
 */
export const buildStructuredSectionsForCourse = (
  sections = [],
  subjects = [],
  courses = [],
  courseValue = ''
) => {
  const courseSections = filterSectionsByCourse(sections, courses, courseValue);
  const courseSubjects = filterSubjectsByCourse(subjects, courses, courseValue);

  if (courseSections.length > 0) {
    return courseSections.map((sec) => {
      const secKey = normalizeCourseKey(sec.section_key || sec.section_code);
      const trackKey = normalizeCourseKey(sec.track_key || sec.course_code);
      return {
        ...sec,
        subjects: courseSubjects.filter(
          (sub) =>
            normalizeCourseKey(sub.track_key || sub.course_code) === trackKey &&
            normalizeCourseKey(sub.section_key || sub.section_code) === secKey
        ),
      };
    });
  }

  const grouped = groupSubjectsBySemester(courseSubjects, courses, courseValue);
  return Object.entries(grouped).map(([label, subs], idx) => ({
    id: `fallback_${idx}`,
    section_key: `sem_${idx + 1}`,
    badge_code: `SEM-${idx + 1}`,
    label,
    telugu_label: '',
    subjects: subs,
  }));
};