/**
 * ============================================================================
 * @file src/utils/courseBatchUtils.js
 * @description Single source of truth on the frontend for course and batch
 *              filtering, labels, and cached reads from `/api/curriculum`
 *              (`public.courses` / `public.course_subjects`) and `/api/batches`
 *              (`public.batches`). Delegates canonical course key and batch
 *              checks to `curriculumHelper.js`.
 *
 *              Batch Rule:
 *              Only batch-enabled courses (`BTC` by default, or courses with
 *              `has_batches: true` in the catalog) use batches. Non-batch
 *              courses ignore batch filters and exclude unassigned placeholders
 *              and closed/inactive batches.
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
 * Fallback course list used only before `/api/curriculum` completes or if the
 * backend catalog endpoint is unreachable.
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
 * Clears the in-memory course catalog cache so the next `fetchDbCourses()`
 * call re-reads `/api/curriculum` from the database.
 */
export const clearCourseCache = () => {
  cachedCourseCatalog = null;
  inFlightCourseRequest = null;
};

/**
 * Clears the in-memory batch cache so the next `fetchDbBatches()` call queries
 * `/api/batches` fresh (for example, after an admin creates or updates a batch).
 */
export const clearBatchCache = () => {
  cachedBatchCatalog = null;
  inFlightBatchRequest = null;
};

/**
 * Returns `true` when a batch value is empty, a placeholder dash, or an
 * unassigned marker rather than a real batch from `public.batches`.
 *
 * @param {*} batchVal
 * @returns {boolean}
 */
export const isUnassignedBatchValue = (batchVal) => {
  const normalized = String(batchVal ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return (
    !normalized ||
    normalized === '—' ||
    normalized === '-' ||
    normalized === 'n/a' ||
    normalized === 'na' ||
    normalized === 'null' ||
    normalized === 'undefined' ||
    normalized === 'to be assigned' ||
    normalized === 'unassigned' ||
    normalized === 'not assigned' ||
    normalized === 'none'
  );
};

/**
 * Returns `true` for closed historical batches (Batch 1 through Batch 7) or
 * records flagged as closed/inactive in `public.batches`.
 *
 * @param {string|object} batchOrObj
 * @param {string} [explicitStatus='']
 * @returns {boolean}
 */
export const isClosedHistoricalBatch = (batchOrObj, explicitStatus = '') => {
  const statusStr = String(
    explicitStatus ||
      (typeof batchOrObj === 'object' && batchOrObj !== null
        ? batchOrObj.status ||
          batchOrObj.batch_status ||
          (batchOrObj.is_closed === true || batchOrObj.is_active === false
            ? 'closed'
            : '')
        : '')
  )
    .trim()
    .toLowerCase();

  if (statusStr === 'closed' || statusStr === 'inactive') {
    return true;
  }

  const label =
    typeof batchOrObj === 'object' && batchOrObj !== null
      ? batchOrObj.batch_name || batchOrObj.batch || batchOrObj.batch_code || ''
      : batchOrObj;

  const match = String(label || '')
    .trim()
    .match(/^batch[\s_-]*0*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
};

/**
 * Determines whether a course is tuition-free using catalog metadata
 * (`is_tuition_free` or `tuition_fee === 0`), falling back to `isBtcCourse`.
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
 * Filters a course list to courses that require tuition/semester fees.
 *
 * @param {Array<string|object>} [courses=STANDARD_COURSES]
 * @returns {Array<string|object>}
 */
export const getFeeApplicableCourses = (courses = STANDARD_COURSES) =>
  (Array.isArray(courses) ? courses : STANDARD_COURSES).filter(
    (course) => !isTuitionFreeCourse(course)
  );

/**
 * Checks whether a record's course matches a selected course filter.
 *
 * @param {string} recordCourse
 * @param {string} filterVal
 * @returns {boolean}
 */
export const matchesCourseFilter = (recordCourse, filterVal) => {
  if (!filterVal || String(filterVal).toUpperCase() === 'ALL') return true;
  return normalizeCourseKey(recordCourse) === normalizeCourseKey(filterVal);
};

export const matchesSelectedCourse = matchesCourseFilter;

/**
 * Checks whether a record's batch matches a selected batch filter. Non-batch
 * records always match.
 *
 * @param {string} recordCourse
 * @param {string} recordBatch
 * @param {string} batchFilterVal
 * @param {string} [batchStatus='']
 * @returns {boolean}
 */
export const matchesBatchFilter = (
  recordCourse,
  recordBatch,
  batchFilterVal,
  batchStatus = ''
) => {
  if (!isBtcCourse(recordCourse)) return true;
  if (
    !batchFilterVal ||
    String(batchFilterVal).toUpperCase() === 'ALL' ||
    isUnassignedBatchValue(batchFilterVal)
  ) {
    return true;
  }
  if (
    isUnassignedBatchValue(recordBatch) ||
    isClosedHistoricalBatch(recordBatch, batchStatus)
  ) {
    return false;
  }
  return (
    String(recordBatch || '').trim().toLowerCase() ===
    String(batchFilterVal || '').trim().toLowerCase()
  );
};

/**
 * Builds a deduplicated list of course names from `extraCourses` and `records`.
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
 * Builds course dropdown options from `baseCourses` and `students`, optionally
 * excluding tuition-free courses such as BTC on fee screens.
 *
 * @param {Array<object>} [students=[]]
 * @param {{ includeBtc?: boolean, baseCourses?: Array<string|object> }} [options]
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
 * Fetches and caches courses from `/api/curriculum` (`public.courses` and
 * `public.course_subjects`), falling back to `STANDARD_COURSES` if needed.
 *
 * @param {{ forceRefresh?: boolean, includeBtc?: boolean }} [options]
 * @returns {Promise<{ courseNames: string[], feeCourses: string[], courseObjects: Array<object> }>}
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
                    (obj) =>
                      normalizeCourseKey(obj.code) === normalizeCourseKey(name)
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
 * Fetches and caches active batches from `/api/batches` (`public.batches`),
 * filtering out unassigned labels and closed/inactive batches.
 *
 * @param {{ forceRefresh?: boolean }} [options={}]
 * @returns {Promise<{ batches: Array<object>, batchNames: string[] }>}
 */
export const fetchDbBatches = async ({ forceRefresh = false } = {}) => {
  if (!cachedBatchCatalog || forceRefresh) {
    if (!inFlightBatchRequest || forceRefresh) {
      inFlightBatchRequest = apiFetch('/api/batches')
        .then((data) => {
          const rawBatches = Array.isArray(data?.batches) ? data.batches : [];
          const batches = rawBatches.filter((b) => {
            const name = String(
              b?.batch_name || b?.batch || b?.batch_code || ''
            ).trim();
            return (
              !isUnassignedBatchValue(name) && !isClosedHistoricalBatch(b, name)
            );
          });
          const batchNames = Array.from(
            new Set(
              batches
                .map((b) => String(b?.batch_name || b?.batch || '').trim())
                .filter((name) => !isUnassignedBatchValue(name))
            )
          );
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
 * Extracts sorted unique active batch names from batch-enabled records and
 * defaults, excluding unassigned placeholders and closed historical batches.
 *
 * @param {Array<object>} [records=[]]
 * @param {Array<string|object>} [defaultBatches=[]]
 * @returns {string[]}
 */
export const extractBtcBatches = (records = [], defaultBatches = []) => {
  const seen = new Map();

  const registerBatch = (rawBatch) => {
    const clean = String(rawBatch ?? '').trim();
    if (
      !clean ||
      clean.toUpperCase() === 'ALL' ||
      clean.toUpperCase() === 'ALL BATCHES' ||
      isUnassignedBatchValue(clean) ||
      isClosedHistoricalBatch(clean)
    ) {
      return;
    }
    const normKey = clean.toLowerCase().replace(/\s+/g, ' ');
    if (!seen.has(normKey)) {
      seen.set(normKey, clean);
    }
  };

  (Array.isArray(defaultBatches) ? defaultBatches : []).forEach(registerBatch);
  (Array.isArray(records) ? records : []).forEach((item) => {
    const courseVal =
      item?.course || item?.course_name || item?.track_key || '';
    if (!isBtcCourse(courseVal)) return;
    const candidateBatch =
      item?.batch || item?.batch_name || item?.batch_code || '';
    registerBatch(candidateBatch);
  });

  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
};

/**
 * Formats course and batch for batch-enabled records (e.g., `"BTC • Batch 10"`),
 * or returns the course name alone when non-batch or unassigned.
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
    !isUnassignedBatchValue(cleanBatch) &&
    !isClosedHistoricalBatch(cleanBatch) &&
    cleanBatch.toUpperCase() !== 'ALL' &&
    cleanBatch.toUpperCase() !== 'ALL BATCHES'
  ) {
    return `${cleanCourse}${separator}${cleanBatch}`;
  }
  return cleanCourse || '—';
};

export const formatCourseWithOptionalBatch = formatCourseAndBatch;

/**
 * Returns the batch label for batch-enabled records, or `nonBtcFallback` for
 * non-batch courses or unassigned/closed batches.
 *
 * @param {string} course
 * @param {string} batch
 * @param {string} [nonBtcFallback='—']
 * @param {string} [batchStatus='']
 * @returns {string}
 */
export const getDisplayBatch = (
  course,
  batch,
  nonBtcFallback = '—',
  batchStatus = ''
) => {
  if (!isBtcCourse(course)) return nonBtcFallback;
  const cleanBatch = String(batch ?? '').trim();
  if (
    isUnassignedBatchValue(cleanBatch) ||
    cleanBatch.toUpperCase() === 'ALL' ||
    cleanBatch.toUpperCase() === 'ALL BATCHES' ||
    isClosedHistoricalBatch(cleanBatch, batchStatus)
  ) {
    return nonBtcFallback;
  }
  return cleanBatch;
};