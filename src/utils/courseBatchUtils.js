/**
 * ============================================================================
 * @file src/utils/courseBatchUtils.js
 * @description Single source of truth on the frontend for course and batch
 *              filtering, labels, and cached reads from `/api/curriculum`
 *              (`public.courses` / `public.course_subjects`) and `/api/batches`
 *              (`public.batches`). No hardcoded batch closure ranges or course
 *              lists are used; batch availability is driven strictly by DB flags.
 *
 *              Batch Rule:
 *              Only batch-enabled courses (`has_batches === true` from DB) use
 *              batches. Non-batch courses ignore batch filters and exclude
 *              unassigned placeholders and closed/inactive batches.
 * ============================================================================
 */

import { apiFetch } from './api';
import {
  fetchNormalizedCurriculum,
  normalizeCourseKey,
  isBtcCourse,
} from './curriculumHelper';

export { normalizeCourseKey, isBtcCourse };

// Empty arrays kept solely for backward import compatibility; DB is source of truth
export const STANDARD_COURSES = [];
export const ALL_STANDARD_COURSES = STANDARD_COURSES;

let cachedCourseCatalog = null;
let inFlightCourseRequest = null;

let cachedBatchCatalog = null;
let inFlightBatchRequest = null;

export const clearCourseCache = () => {
  cachedCourseCatalog = null;
  inFlightCourseRequest = null;
};

export const clearBatchCache = () => {
  cachedBatchCatalog = null;
  inFlightBatchRequest = null;
};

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

export const isClosedHistoricalBatch = (batchOrObj, explicitStatus = '') => {
  const statusStr = String(
    explicitStatus ||
      (typeof batchOrObj === 'object' && batchOrObj !== null
        ? batchOrObj.status || batchOrObj.batch_status || ''
        : '')
  )
    .trim()
    .toLowerCase();

  if (
    statusStr === 'closed' ||
    statusStr === 'inactive' ||
    statusStr === 'archived' ||
    statusStr === 'completed' ||
    statusStr === 'disabled' ||
    statusStr === 'blocked' ||
    statusStr === 'draft'
  ) {
    return true;
  }

  if (typeof batchOrObj === 'object' && batchOrObj !== null) {
    if (
      batchOrObj.is_closed === true ||
      batchOrObj.is_active === false ||
      batchOrObj.is_blocked === true
    ) {
      return true;
    }
  }

  return false;
};

/**
 * Returns `true` only when a batch record from `public.batches` is explicitly
 * active (and not closed, archived, completed, blocked, or inactive).
 */
export const isActiveBatchRecord = (batchOrObj) => {
  if (!batchOrObj) return false;

  if (typeof batchOrObj === 'string') {
    const clean = batchOrObj.trim();
    return (
      Boolean(clean) &&
      !isUnassignedBatchValue(clean) &&
      !isClosedHistoricalBatch(clean)
    );
  }

  if (typeof batchOrObj !== 'object') return false;

  if (batchOrObj.is_blocked === true || batchOrObj.is_closed === true) {
    return false;
  }

  const statusVal = String(
    batchOrObj.status ?? batchOrObj.batch_status ?? batchOrObj.state ?? ''
  )
    .trim()
    .toLowerCase();

  if (
    statusVal &&
    [
      'inactive',
      'closed',
      'archived',
      'completed',
      'disabled',
      'blocked',
      'draft',
    ].includes(statusVal)
  ) {
    return false;
  }

  if (typeof batchOrObj.is_active === 'boolean') {
    return batchOrObj.is_active;
  }
  if (typeof batchOrObj.active === 'boolean') {
    return batchOrObj.active;
  }

  return statusVal === 'active' || statusVal === 'open';
};

export const isTuitionFreeCourse = (courseOrObj) => {
  if (courseOrObj && typeof courseOrObj === 'object') {
    if (typeof courseOrObj.is_tuition_free === 'boolean') {
      return courseOrObj.is_tuition_free;
    }
    if (courseOrObj.tuition_fee !== undefined && courseOrObj.tuition_fee !== null) {
      return Number(courseOrObj.tuition_fee) === 0;
    }
    return isBtcCourse(courseOrObj);
  }
  return isBtcCourse(courseOrObj);
};

export const getFeeApplicableCourses = (courses = STANDARD_COURSES) =>
  (Array.isArray(courses) ? courses : []).filter(
    (course) => !isTuitionFreeCourse(course)
  );

export const matchesCourseFilter = (recordCourse, filterVal) => {
  if (!filterVal || String(filterVal).toUpperCase() === 'ALL') return true;
  return normalizeCourseKey(recordCourse) === normalizeCourseKey(filterVal);
};

export const matchesSelectedCourse = matchesCourseFilter;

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
          const mergedNames = buildCourseFilterOptions(dbCodes, []);

          const feeOnly = mergedNames.filter((name) => {
            const matchedObj = dbObjects.find(
              (obj) =>
                normalizeCourseKey(obj.code) === normalizeCourseKey(name)
            );
            return matchedObj
              ? !isTuitionFreeCourse(matchedObj)
              : !isTuitionFreeCourse(name);
          });

          cachedCourseCatalog = {
            courseNames: mergedNames,
            feeCourses: feeOnly,
            courseObjects: dbObjects,
          };
          return cachedCourseCatalog;
        })
        .catch(() => {
          cachedCourseCatalog = {
            courseNames: [],
            feeCourses: [],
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

export const fetchDbBatches = async ({ forceRefresh = false } = {}) => {
  if (!cachedBatchCatalog || forceRefresh) {
    if (!inFlightBatchRequest || forceRefresh) {
      inFlightBatchRequest = apiFetch('/api/batches')
        .then((data) => {
          const rawBatches = Array.isArray(data?.batches)
            ? data.batches
            : Array.isArray(data)
              ? data
              : [];
          const batches = rawBatches.filter((b) => {
            const name = String(
              b?.batch_name || b?.batch || b?.batch_code || ''
            ).trim();
            return !isUnassignedBatchValue(name) && isActiveBatchRecord(b);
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

export const extractBtcBatches = (records = [], defaultBatches = []) => {
  const seen = new Map();

  const registerBatch = (rawBatch) => {
    if (typeof rawBatch === 'object' && rawBatch !== null) {
      if (!isActiveBatchRecord(rawBatch)) return;
    }
    const clean = String(
      typeof rawBatch === 'object' && rawBatch !== null
        ? rawBatch.batch_name || rawBatch.batch || rawBatch.batch_code || ''
        : rawBatch ?? ''
    ).trim();
    if (
      !clean ||
      clean.toUpperCase() === 'ALL' ||
      clean.toUpperCase() === 'ALL BATCHES' ||
      isUnassignedBatchValue(clean)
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
    if (isClosedHistoricalBatch(item, item?.batch_status || '')) return;
    const candidateBatch =
      item?.batch || item?.batch_name || item?.batch_code || '';
    registerBatch(candidateBatch);
  });

  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
};

export const formatCourseAndBatch = (course, batch, separator = ' • ') => {
  const cleanCourse = String(course || '').trim();
  const cleanBatch = String(batch || '').trim();

  if (
    isBtcCourse(cleanCourse) &&
    !isUnassignedBatchValue(cleanBatch) &&
    cleanBatch.toUpperCase() !== 'ALL' &&
    cleanBatch.toUpperCase() !== 'ALL BATCHES'
  ) {
    return `${cleanCourse}${separator}${cleanBatch}`;
  }
  return cleanCourse || '—';
};

export const formatCourseWithOptionalBatch = formatCourseAndBatch;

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