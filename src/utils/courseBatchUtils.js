/**
 * ============================================================================
 * @file courseBatchUtils.js
 * @description Centralized Course & Batch normalization, filtering, and
 *              display helpers. Ensures Batch UI/columns/badges appear
 *              exclusively for BTC across the entire application.
 * ============================================================================
 */

export const STANDARD_COURSES = [
    'BTC',
    'D.Th',
    'B.Th',
    'M.Min / M.Div',
    'M.Th',
];

/**
 * Normalizes any course or track string into a canonical uppercase key
 * (e.g., "M.Min", "M.Div", "mmin_mdiv" -> "M.MIN/M.DIV").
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
 * Returns true ONLY when the course or track key represents BTC.
 * Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) do not use batches.
 */
export const isBtcCourse = (courseOrTrack) => {
    const alnum = String(courseOrTrack || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
    return alnum === 'BTC';
};

/**
 * Checks whether a student's or record's course matches a selected filter.
 */
export const matchesCourseFilter = (recordCourse, filterVal) => {
    if (!filterVal || String(filterVal).toUpperCase() === 'ALL') return true;
    return normalizeCourseKey(recordCourse) === normalizeCourseKey(filterVal);
};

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
 * Builds a deduplicated list of course names starting with STANDARD_COURSES
 * plus any custom courses found in the provided records.
 */
export const buildCourseFilterOptions = (records = [], extraCourses = STANDARD_COURSES) => {
    const map = new Map();
    (Array.isArray(extraCourses) ? extraCourses : []).forEach((course) => {
        const key = normalizeCourseKey(course);
        if (key && !map.has(key)) {
            map.set(key, String(course).trim());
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

/**
 * Returns the batch display value for BTC, or empty/fallback for non-BTC.
 */
export const getDisplayBatch = (course, batch, nonBtcFallback = '—') => {
    if (!isBtcCourse(course)) return nonBtcFallback;
    const cleanBatch = String(batch || '').trim();
    return cleanBatch || '—';
};