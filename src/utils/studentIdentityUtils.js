/**
 * ============================================================================
 * @file src/utils/studentIdentityUtils.js
 * @description Centralized student basic-details & identity helpers across
 *              the application. Re-exports batch/course helpers from
 *              `courseBatchUtils.js` to avoid duplicate logic.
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
} from './courseBatchUtils';

export { isBtcCourse, getDisplayBatch, formatCourseAndBatch };

/**
 * Resolves a student's formatted roll number from common record field names.
 *
 * @param {object|null|undefined} record
 * @param {string} [fallback='—']
 * @returns {string}
 */
export const getStudentRollNumber = (record, fallback = '—') => {
  if (!record || typeof record !== 'object') return fallback;

  const formatted = formatStudentRollNo(record, { useYearForNonBtc: true });
  if (formatted) return formatted;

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
      return String(candidate).trim();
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
 *
 * @param {object} [record={}]
 * @param {object} [options={}]
 * @returns {object}
 */
export const getStudentBasicDetails = (record = {}, options = {}) => {
  const {
    fallbackName = 'Student',
    fallbackRoll = '—',
    fallbackCourse = '—',
    nonBtcBatchFallback = '',
  } = options;

  const fullName = getStudentFullName(record, fallbackName);
  const rollNumber = getStudentRollNumber(record, fallbackRoll);
  const course = String(record?.course || fallbackCourse).trim() || fallbackCourse;
  const isBtc = isBtcCourse(course);
  const batch = getDisplayBatch(course, record?.batch, nonBtcBatchFallback);
  const courseAndBatch = formatCourseAndBatch(course, record?.batch);

  return {
    id: record?.id ?? record?.student_id ?? null,
    rollNumber,
    fullName,
    course,
    isBtc,
    batch,
    courseAndBatch,
    phone: String(record?.phone || record?.mobile || '—').trim() || '—',
    email: String(record?.email || '').trim(),
    district: String(record?.district || '—').trim() || '—',
  };
};