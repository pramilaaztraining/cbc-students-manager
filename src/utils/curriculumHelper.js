/**
 * ============================================================================
 * @file src/utils/curriculumHelper.js
 * @description Single frontend source of truth for normalizing, fetching,
 *              filtering, and grouping courses, sections, and subjects.
 * ============================================================================
 */

import { apiFetch } from './api';

/**
 * Normalizes any course or track string into a canonical lowercase alphanumeric
 * key (e.g., "M.Min / M.Div" -> "mminmdiv", "D.Th" -> "dth").
 *
 * @param {string} val
 * @returns {string}
 */
export const normalizeCourseKey = (val) => {
  const alnum = String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  if (!alnum) return '';
  if (alnum === 'mmin' || alnum === 'mdiv' || alnum === 'mminmdiv') {
    return 'mminmdiv';
  }
  return alnum;
};

/**
 * Returns true ONLY when the course or track represents BTC.
 *
 * @param {string|object} courseOrTrack
 * @returns {boolean}
 */
export const isBtcCourse = (courseOrTrack) => {
  if (courseOrTrack && typeof courseOrTrack === 'object') {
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

export const getCourseCode = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return String(
    item.course_name || item.code || item.course_code || item.track_key || ''
  ).trim();
};

export const getCourseLabel = (courseObj) => {
  const code = getCourseCode(courseObj);
  if (!code) return '';
  const title = String(courseObj?.title || '').trim();
  return title && title.toLowerCase() !== code.toLowerCase()
    ? `${code} — ${title}`
    : code;
};

export const formatYearSemester = (row) => {
  if (!row) return 'General / All Semesters';
  return String(
    row.semester || row.section_label || row.year_semester || 'General / All Semesters'
  ).trim();
};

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
 * Fetches normalized curriculum data from `/api/curriculum`.
 *
 * @param {Function} [fetcher=apiFetch]
 * @returns {Promise<{ courses: Array, sections: Array, subjects: Array, batches: Array }>}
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
    return {
      ...c,
      code,
      label: getCourseLabel({ ...c, code }),
    };
  });

  return {
    courses,
    sections: Array.isArray(data.sections) ? data.sections : [],
    subjects: Array.isArray(data.subjects) ? data.subjects : [],
    batches: Array.isArray(data.batches) ? data.batches : [],
  };
};

const filterByCourse = (items = [], courses = [], courseValue = 'ALL') => {
  if (!courseValue || String(courseValue).trim().toUpperCase() === 'ALL') {
    return items;
  }

  const matchedCourses = courses.filter((c) => doesCourseMatch(c, courseValue));
  if (matchedCourses.length > 0) {
    const trackKeys = new Set(matchedCourses.map((c) => normalizeCourseKey(c.track_key)));
    return items.filter((item) => trackKeys.has(normalizeCourseKey(item?.track_key)));
  }

  const target = normalizeCourseKey(courseValue);
  return items.filter(
    (item) =>
      normalizeCourseKey(item?.track_key) === target ||
      normalizeCourseKey(item?.course_code) === target
  );
};

export const filterSubjectsByCourse = (subjects = [], courses = [], courseValue = 'ALL') =>
  filterByCourse(subjects, courses, courseValue);

export const filterSectionsByCourse = (sections = [], courses = [], courseValue = '') => {
  if (!courseValue) return [];
  return filterByCourse(sections, courses, courseValue);
};

export const groupSubjectsBySemester = (subjects = [], courses = [], courseValue = 'ALL') => {
  const filtered = filterSubjectsByCourse(subjects, courses, courseValue);
  return filtered.reduce((acc, sub) => {
    const key = formatYearSemester(sub);
    if (!acc[key]) acc[key] = [];
    acc[key].push(sub);
    return acc;
  }, {});
};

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
      const trackKey = normalizeCourseKey(sec.track_key);
      return {
        ...sec,
        subjects: courseSubjects.filter(
          (sub) =>
            normalizeCourseKey(sub.track_key) === trackKey &&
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