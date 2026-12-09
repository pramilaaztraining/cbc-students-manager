/**
 * ============================================================================
 * @file src/utils/courseBatchUtils.js
 * @description Single Source of Truth for Courses & Batches across the entire
 *              CBC Students Manager application.
 *
 *              Key Responsibilities:
 *              1. Fetches courses dynamically from PostgreSQL via
 *                 `fetchNormalizedCurriculum` (`/api/curriculum/catalog`) with
 *                 in-memory caching and `STANDARD_COURSES` cold-start fallback
 *                 so dropdowns render immediately before the backend wakes up.
 *              2. Normalizes course keys (e.g., "M.Min", "M.Div" -> "M.MIN/M.DIV").
 *              3. Derives tuition-free vs. fee-applicable courses dynamically
 *                 from `STANDARD_COURSES` and DB metadata (no duplicate list).
 *              4. Enforces BTC-only batch visibility, filtering, and formatting
 *                 across all screens, tables, and PDF/Excel exports.
 * ============================================================================
 */

import { apiFetch } from './api';
import { fetchNormalizedCurriculum } from './curriculumHelper';

/**
 * Cold-start & offline fallback course list used immediately on initial render
 * before `/api/curriculum/catalog` responds or if the backend is unreachable.
 */
export const STANDARD_COURSES = [
  'BTC',
  'D.Th',
  'B.Th',
  'M.Min / M.Div',
  'M.Th',
];

// Backward-compatible alias for any callers referencing `ALL_STANDARD_COURSES`
export const ALL_STANDARD_COURSES = STANDARD_COURSES;

// In-memory cache so multiple screens (Registration, Fees, Exams, Reports)
// share one database fetch per session unless `forceRefresh` is requested.
let cachedCourseCatalog = null;
let inFlightCourseRequest = null;

/**
 * Normalizes any course or track string into a canonical uppercase key
 * (e.g., "M.Min", "M.Div", "mmin_mdiv" -> "M.MIN/M.DIV").
 *
 * @param {string} val
 * @returns {string}
 */
export const normalizeCourseKey = (val) => {
  const compact = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

  if (!compact) return '';
  if (
    compact === 'M.MIN' ||
    compact === 'M.DIV' ||
    compact === 'M.MIN/M.DIV' ||
    compact === 'MMIN' ||
    compact === 'MDIV' ||
    compact === 'MMINMDIV'
  ) {
    return 'M.MIN/M.DIV';
  }
  return compact;
};

/**
 * Returns true ONLY when the course or track represents BTC.
 * Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) do not use batches.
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
      courseOrTrack.code || courseOrTrack.course_name || courseOrTrack.course
    );
  }

  const alnum = String(courseOrTrack || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return alnum === 'BTC';
};

/**
 * Determines whether a course is tuition-free using DB metadata
 * (`is_tuition_free` or `tuition_fee === 0`), falling back to BTC check.
 *
 * @param {string|object} courseOrObj
 * @returns {boolean}
 */
export const isTuitionFreeCourse = (courseOrObj) => {
  if (courseOrObj && typeof courseOrObj === 'object') {
    if (typeof courseOrObj.is_tuition_free === 'boolean') {
      return courseOrObj.is_tuition_free;
    }
    if (courseOrObj.tuition_fee !== undefined && courseOrObj.tuition_fee !== null) {
      return Number(courseOrObj.tuition_fee) === 0;
    }
    return isBtcCourse(
      courseOrObj.code || courseOrObj.course_name || courseOrObj.course
    );
  }
  return isBtcCourse(courseOrObj);
};

/**
 * Dynamically derives fee-applicable courses from `STANDARD_COURSES` (or any
 * supplied course array) by excluding tuition-free courses.
 *
 * @param {Array<string|object>} [courses=STANDARD_COURSES]
 * @returns {Array<string|object>}
 */
export const getFeeApplicableCourses = (courses = STANDARD_COURSES) =>
  (Array.isArray(courses) ? courses : STANDARD_COURSES).filter(
    (course) => !isTuitionFreeCourse(course)
  );

/**
 * Checks whether a student's or record's course matches a selected filter.
 *
 * @param {string} recordCourse
 * @param {string} filterVal
 * @returns {boolean}
 */
export const matchesCourseFilter = (recordCourse, filterVal) => {
  if (!filterVal || String(filterVal).toUpperCase() === 'ALL') return true;
  return normalizeCourseKey(recordCourse) === normalizeCourseKey(filterVal);
};

// Backward-compatible alias for screens that previously imported `matchesSelectedCourse`
export const matchesSelectedCourse = matchesCourseFilter;

/**
 * Checks whether a student's or record's batch matches a selected batch filter.
 * Always returns true for non-BTC courses since they do not have batches.
 *
 * @param {string} recordCourse
 * @param {string} recordBatch
 * @param {string} batchFilterVal
 * @returns {boolean}
 */
export const matchesBatchFilter = (recordCourse, recordBatch, batchFilterVal) => {
  if (!isBtcCourse(recordCourse)) return true;
  if (!batchFilterVal || String(batchFilterVal).toUpperCase() === 'ALL') return true;
  return (
    String(recordBatch || '').trim().toLowerCase() ===
    String(batchFilterVal || '').trim().toLowerCase()
  );
};

/**
 * Builds a deduplicated list of course names starting with `extraCourses`
 * (defaults to `STANDARD_COURSES` cold-start fallback) plus any custom/DB
 * courses found in `records`.
 *
 * @param {Array<string|object>} [records=[]]
 * @param {Array<string|object>} [extraCourses=STANDARD_COURSES]
 * @returns {string[]}
 */
export const buildCourseFilterOptions = (
  records = [],
  extraCourses = STANDARD_COURSES
) => {
  const map = new Map();
  (Array.isArray(extraCourses) ? extraCourses : []).forEach((course) => {
    const raw =
      typeof course === 'string'
        ? course
        : course?.code || course?.course_name || course?.course;
    const clean = String(raw || '').trim();
    const key = normalizeCourseKey(clean);
    if (key && !map.has(key)) {
      map.set(key, clean);
    }
  });
  (Array.isArray(records) ? records : []).forEach((item) => {
    const raw = typeof item === 'string' ? item : item?.course;
    const clean = String(raw || '').trim();
    const key = normalizeCourseKey(clean);
    if (key && !map.has(key)) {
      map.set(key, clean);
    }
  });
  return Array.from(map.values());
};

/**
 * Builds course dropdown options from a base course list (defaults to
 * `STANDARD_COURSES`) plus student records, with optional exclusion of
 * tuition-free courses (e.g., on Fee screens).
 *
 * @param {Array<object>} [students=[]]
 * @param {object} [options={}]
 * @param {boolean} [options.includeBtc=true]
 * @param {Array<string|object>} [options.baseCourses=STANDARD_COURSES]
 * @returns {string[]}
 */
export const buildCourseOptions = (
  students = [],
  { includeBtc = true, baseCourses = STANDARD_COURSES } = {}
) => {
  const sourceList = includeBtc
    ? baseCourses
    : getFeeApplicableCourses(baseCourses);
  const map = new Map();

  (Array.isArray(sourceList) ? sourceList : []).forEach((course) => {
    const clean = String(
      typeof course === 'string'
        ? course
        : course?.code || course?.course_name || course?.course || ''
    ).trim();
    const key = normalizeCourseKey(clean);
    if (key && !map.has(key)) {
      map.set(key, clean);
    }
  });

  (Array.isArray(students) ? students : []).forEach((stu) => {
    const courseName = String(stu?.course || '').trim();
    const key = normalizeCourseKey(courseName);
    if (!key) return;
    if (!includeBtc && isTuitionFreeCourse(courseName)) return;
    if (!map.has(key)) {
      map.set(key, courseName);
    }
  });

  return Array.from(map.values());
};

/**
 * Fetches courses from PostgreSQL (`/api/curriculum/catalog`) once and caches
 * the result across all screens, falling back cleanly to `STANDARD_COURSES`
 * during cold starts or offline states.
 *
 * @param {object} [options={}]
 * @param {boolean} [options.forceRefresh=false] - Bypasses in-memory cache
 * @param {boolean} [options.includeBtc=true]    - Pass `false` on Fee screens
 * @returns {Promise<{ courseNames: string[], feeCourses: string[], courseObjects: object[] }>}
 */
export const fetchDbCourses = async ({
  forceRefresh = false,
  includeBtc = true,
} = {}) => {
  if (!cachedCourseCatalog || forceRefresh) {
    if (!inFlightCourseRequest || forceRefresh) {
      inFlightCourseRequest = fetchNormalizedCurriculum(apiFetch)
        .then(({ courses }) => {
          const dbObjects = Array.isArray(courses) ? courses : [];
          const dbCodes = dbObjects.map((c) => c.code).filter(Boolean);

          // Merge DB courses with STANDARD_COURSES cold-start baseline
          const mergedNames =
            dbCodes.length > 0
              ? buildCourseFilterOptions(dbCodes, STANDARD_COURSES)
              : [...STANDARD_COURSES];

          // Derive fee-applicable courses using DB metadata when available
          const feeOnly =
            dbObjects.length > 0
              ? mergedNames.filter((name) => {
                  const matchedObj = dbObjects.find(
                    (obj) => normalizeCourseKey(obj.code) === normalizeCourseKey(name)
                  );
                  return matchedObj
                    ? !isTuitionFreeCourse(matchedObj)
                    : !isTuitionFreeCourse(name);
                })
              : getFeeApplicableCourses(mergedNames);

          cachedCourseCatalog = {
            courseNames: mergedNames,
            feeCourses: feeOnly,
            courseObjects: dbObjects,
          };
          return cachedCourseCatalog;
        })
        .catch(() => {
          // Cold-start / offline fallback so dropdowns never render empty
          cachedCourseCatalog = {
            courseNames: [...STANDARD_COURSES],
            feeCourses: getFeeApplicableCourses(STANDARD_COURSES),
            courseObjects: [],
          };
          return cachedCourseCatalog;
        })
        .finally(() => {
          inFlightCourseRequest = null;
        });
    }
    await inFlightCourseRequest;
  }

  return {
    ...cachedCourseCatalog,
    courseNames: includeBtc
      ? cachedCourseCatalog.courseNames
      : cachedCourseCatalog.feeCourses,
  };
};

/**
 * Extracts sorted unique batch labels from BTC records only.
 *
 * @param {Array<object>} [records=[]]
 * @param {string[]} [defaultBatches=[]]
 * @returns {string[]}
 */
export const extractBtcBatches = (records = [], defaultBatches = []) => {
  const set = new Set(
    (Array.isArray(defaultBatches) ? defaultBatches : []).filter(
      (b) => b && String(b).toUpperCase() !== 'ALL'
    )
  );
  (Array.isArray(records) ? records : []).forEach((item) => {
    if (isBtcCourse(item?.course) && item?.batch && String(item.batch).trim()) {
      set.add(String(item.batch).trim());
    }
  });
  return Array.from(set).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
};

/**
 * Formats course and batch together for BTC (e.g., "BTC • Batch 10"),
 * or returns the course name alone for non-BTC courses (e.g., "B.Th").
 *
 * @param {string} course
 * @param {string} batch
 * @param {string} [separator=' • ']
 * @returns {string}
 */
export const formatCourseAndBatch = (course, batch, separator = ' • ') => {
  const cleanCourse = String(course || '').trim();
  const cleanBatch = String(batch || '').trim();

  if (
    isBtcCourse(cleanCourse) &&
    cleanBatch &&
    cleanBatch.toUpperCase() !== 'ALL' &&
    cleanBatch !== '—'
  ) {
    return `${cleanCourse}${separator}${cleanBatch}`;
  }
  return cleanCourse || '—';
};

// Backward-compatible alias for screens that previously imported `formatCourseWithOptionalBatch`
export const formatCourseWithOptionalBatch = formatCourseAndBatch;

/**
 * Returns the batch display value for BTC, or empty/fallback for non-BTC.
 *
 * @param {string} course
 * @param {string} batch
 * @param {string} [nonBtcFallback='—']
 * @returns {string}
 */
export const getDisplayBatch = (course, batch, nonBtcFallback = '—') => {
  if (!isBtcCourse(course)) return nonBtcFallback;
  const cleanBatch = String(batch || '').trim();
  return cleanBatch || '—';
};