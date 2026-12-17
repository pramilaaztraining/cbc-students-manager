/**
 * ============================================================================
 * @file src/utils/courseBatchUtils.js
 * @description Single Source of Truth for Courses & Batches across the entire
 *              CBC Students Manager application. Delegates canonical course key
 *              and BTC checks to `curriculumHelper.js` to avoid duplication.
 *              Includes cached `fetchDbBatches()` + `clearBatchCache()` backed
 *              by PostgreSQL `public.batches`.
 * ============================================================================
 */

import { apiFetch } from './api';
import {
  fetchNormalizedCurriculum,
  normalizeCourseKey,
  isBtcCourse,
} from './curriculumHelper';

export { normalizeCourseKey, isBtcCourse };

/**
 * Cold-start & offline fallback course list used immediately on initial render
 * before `/api/curriculum` responds or if the backend is unreachable.
 */
export const STANDARD_COURSES = [
  'BTC',
  'D.Th',
  'B.Th',
  'M.Min / M.Div',
  'M.Th',
];

export const ALL_STANDARD_COURSES = STANDARD_COURSES;

let cachedCourseCatalog = null;
let inFlightCourseRequest = null;

let cachedBatchCatalog = null;
let inFlightBatchRequest = null;

/**
 * Clears the cached DB batch list so the next `fetchDbBatches()` call fetches
 * fresh data (call after Admin updates or adds a batch).
 */
export const clearBatchCache = () => {
  cachedBatchCatalog = null;
  inFlightBatchRequest = null;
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
 * Dynamically derives fee-applicable courses by excluding tuition-free courses.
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
 */
export const matchesCourseFilter = (recordCourse, filterVal) => {
  if (!filterVal || String(filterVal).toUpperCase() === 'ALL') return true;
  return normalizeCourseKey(recordCourse) === normalizeCourseKey(filterVal);
};

export const matchesSelectedCourse = matchesCourseFilter;

/**
 * Checks whether a student's or record's batch matches a selected batch filter.
 * Always returns true for non-BTC courses since they do not have batches.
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
 * plus any custom/DB courses found in `records`.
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
 * Builds course dropdown options from a base course list plus student records,
 * with optional exclusion of tuition-free courses (e.g., on Fee screens).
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
 * Fetches courses from PostgreSQL (`/api/curriculum`) once and caches
 * the result across all screens, falling back to `STANDARD_COURSES`.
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

          const mergedNames =
            dbCodes.length > 0
              ? buildCourseFilterOptions(dbCodes, STANDARD_COURSES)
              : [...STANDARD_COURSES];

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
 * Fetches active batches from PostgreSQL (`GET /api/batches`), cached across
 * screens. Pass `{ forceRefresh: true }` to bypass cache after admin edits.
 *
 * @param {{ forceRefresh?: boolean }} [options={}]
 * @returns {Promise<{ batches: Array<object>, batchNames: string[] }>}
 */
export const fetchDbBatches = async ({ forceRefresh = false } = {}) => {
  if (!cachedBatchCatalog || forceRefresh) {
    if (!inFlightBatchRequest || forceRefresh) {
      inFlightBatchRequest = apiFetch('/api/batches')
        .then((data) => {
          const batches = Array.isArray(data?.batches) ? data.batches : [];
          const batchNames = batches.map((b) => b.batch_name).filter(Boolean);
          cachedBatchCatalog = { batches, batchNames };
          return cachedBatchCatalog;
        })
        .catch(() => {
          cachedBatchCatalog = { batches: [], batchNames: [] };
          return cachedBatchCatalog;
        })
        .finally(() => {
          inFlightBatchRequest = null;
        });
    }
    await inFlightBatchRequest;
  }

  return cachedBatchCatalog;
};

/**
 * Extracts sorted unique batch labels from BTC records only.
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

export const formatCourseWithOptionalBatch = formatCourseAndBatch;

/**
 * Returns the batch display value for BTC, or `nonBtcFallback` for non-BTC.
 */
export const getDisplayBatch = (course, batch, nonBtcFallback = '—') => {
  if (!isBtcCourse(course)) return nonBtcFallback;
  const cleanBatch = String(batch || '').trim();
  return cleanBatch || nonBtcFallback;
};