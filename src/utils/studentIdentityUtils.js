/**
 * ============================================================================
 * @file src/utils/studentIdentityUtils.js
 * @description Centralized student basic-details & identity helpers across
 *              the application. Re-exports batch/course helpers (including
 *              `fetchDbBatches` backed by PostgreSQL `public.batches`) from
 *              `courseBatchUtils.js` to avoid duplicate logic.
 *
 * Updates in this revision:
 *  - Passed `batchStatus` into `getDisplayBatch` inside `getStudentBasicDetails`
 *    so closed/inactive batch metadata is evaluated consistently.
 *  - Added `isLegacyRollPlaceholder` and filtered out `*_NEW_*` placeholder
 *    roll numbers (e.g., `BTC_NEW_01`) inside `getStudentRollNumber` so
 *    unassigned students display `Pending` instead of colliding roll numbers.
 * ============================================================================
 */

import {
  formatStudentRollNo,
  formatStudentFullName,
} from '../screens/StudentDetail/StudentFormConstants';
import {
  isBtcCourse,
  getDisplayBatch,
  formatCourseAndBatch,
  fetchDbBatches,
} from './courseBatchUtils';

export { isBtcCourse, getDisplayBatch, formatCourseAndBatch, fetchDbBatches };

/**
 * Checks whether a roll number is a legacy unassigned placeholder
 * such as `BTC_NEW_01`.
 *
 * @param {string|null|undefined} value
 * @returns {boolean}
 */
export const isLegacyRollPlaceholder = (value) => {
  if (!value) return false;
  return /^[A-Z]+_NEW_\d+$/i.test(String(value).trim());
};

/**
 * Resolves a student's formatted roll number from common record field names.
 * Filters out legacy `*_NEW_*` placeholders so unassigned students do not
 * display colliding values like `BTC_NEW_01`.
 *
 * @param {object|null|undefined} record
 * @param {string} [fallback='Pending']
 * @returns {string}
 */
export const getStudentRollNumber = (record, fallback = 'Pending') => {
  if (!record || typeof record !== 'object') return fallback;

  const formatted = formatStudentRollNo(record, { useYearForNonBtc: true });
  if (formatted && !isLegacyRollPlaceholder(formatted)) {
    return formatted;
  }

  const rollCandidates = [
    record.roll_number,
    record.rollNumber,
    record.batch_roll_number,
    record.student_roll_number,
    record.roll_no,
    record.rollNo,
  ];

  for (const candidate of rollCandidates) {
    if (
      candidate !== undefined &&
      candidate !== null &&
      String(candidate).trim() !== ''
    ) {
      const cleaned = String(candidate).trim();
      if (!isLegacyRollPlaceholder(cleaned)) {
        return cleaned;
      }
    }
  }

  return fallback;
};

/**
 * Formats the student's full name cleanly WITHOUT appending ID or Roll Number.
 *
 * @param {object|null|undefined} record
 * @param {string} [fallback='Student']
 * @returns {string}
 */
export const getStudentFullName = (record, fallback = 'Student') => {
  if (!record || typeof record !== 'object') return fallback;

  const formatted = formatStudentFullName(record);
  if (formatted) return formatted;

  const singleNameField =
    record.full_name ||
    record.fullName ||
    record.student_name ||
    record.studentName ||
    record.name ||
    '';

  return String(singleNameField || '').trim() || fallback;
};

/**
 * Builds a normalized basic-details object with separate identity fields so
 * tables, cards, dropdowns, and PDFs can display Roll Number and Name
 * side-by-side or in separate columns without concatenating them.
 * Supports DB-backed batch fields (`batch`, `batch_name`, `batch_code`).
 *
 * @param {object} [record={}]
 * @param {object} [options={}]
 * @returns {object}
 */
export const getStudentBasicDetails = (record = {}, options = {}) => {
  const {
    fallbackName = 'Student',
    fallbackRoll = 'Pending',
    fallbackCourse = '—',
    nonBtcBatchFallback = '',
  } = options;

  const fullName = getStudentFullName(record, fallbackName);
  const rollNumber = getStudentRollNumber(record, fallbackRoll);
  const course =
    String(record?.course || fallbackCourse).trim() || fallbackCourse;
  const isBtc = isBtcCourse(course);

  const rawBatch =
    record?.batch || record?.batch_name || record?.batchName || '';
  const batchCode = String(
    record?.batch_code || record?.batchCode || ''
  ).trim();
  const batchStatus = String(
    record?.batch_status ||
      (typeof record?.is_closed === 'boolean'
        ? record.is_closed
          ? 'closed'
          : 'open'
        : '')
  ).trim();

  const batch = getDisplayBatch(
    course,
    rawBatch,
    nonBtcBatchFallback,
    batchStatus
  );
  const courseAndBatch = formatCourseAndBatch(course, rawBatch);

  return {
    id: record?.id ?? record?.student_id ?? null,
    rollNumber,
    fullName,
    course,
    isBtc,
    batch,
    batchCode,
    batchStatus,
    courseAndBatch,
    phone: String(record?.phone || record?.mobile || '—').trim() || '—',
    email: String(record?.email || '').trim(),
    district: String(record?.district || '—').trim() || '—',
  };
};