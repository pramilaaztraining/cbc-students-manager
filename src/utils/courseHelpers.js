/**
 * ============================================================================
 * @file src/utils/courseHelpers.js
 * @description Shared course normalization and BTC-only batch visibility helpers.
 * ============================================================================
 */

export const normalizeCourseKey = (val) => {
  const compact = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!compact) return '';
  if (compact === 'M.MIN' || compact === 'M.DIV' || compact === 'M.MIN/M.DIV') {
    return 'M.MIN/M.DIV';
  }
  return compact;
};

/**
 * Returns true ONLY when the course is BTC.
 * Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) do not use batches.
 */
export const isBtcCourse = (courseVal) => {
  const alnum = String(courseVal || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return alnum === 'BTC';
};

/**
 * Formats course and batch together for BTC, or course alone for non-BTC.
 */
export const formatCourseWithOptionalBatch = (course, batch) => {
  const cleanCourse = String(course || '').trim();
  const cleanBatch = String(batch || '').trim();
  if (isBtcCourse(cleanCourse) && cleanBatch) {
    return `${cleanCourse} • ${cleanBatch}`;
  }
  return cleanCourse || '—';
};