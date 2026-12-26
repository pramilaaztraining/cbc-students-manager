/**
 * ============================================================================
 * @file src/utils/studentIdentityUtils.js
 * @description Centralized student basic-details & identity helpers across
 *              the application. Re-exports batch/course helpers (including
 *              `fetchDbBatches` backed by PostgreSQL `public.batches`) from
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
  fetchDbBatches,
} from './courseBatchUtils';

export { isBtcCourse, getDisplayBatch, formatCourseAndBatch, fetchDbBatches };

export const isLegacyRollPlaceholder = (value) => {
  if (!value) return false;
  return /^[A-Z]+_NEW_\d+$/i.test(String(value).trim());
};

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

export const getStudentBasicDetails = (record = {}, options = {}) => {
  const safeRecord = record && typeof record === 'object' ? record : {};
  const {
    fallbackName = 'Student',
    fallbackRoll = 'Pending',
    fallbackCourse = '—',
    nonBtcBatchFallback = '',
  } = options || {};

  const fullName = getStudentFullName(safeRecord, fallbackName);
  const rollNumber = getStudentRollNumber(safeRecord, fallbackRoll);
  const course =
    String(safeRecord.course || fallbackCourse).trim() || fallbackCourse;
  const isBtc = isBtcCourse(course);

  const rawBatch =
    safeRecord.batch || safeRecord.batch_name || safeRecord.batchName || '';
  const batchCode = String(
    safeRecord.batch_code || safeRecord.batchCode || ''
  ).trim();
  const batchStatus = String(
    safeRecord.batch_status ||
      (typeof safeRecord.is_closed === 'boolean'
        ? safeRecord.is_closed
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
    id: safeRecord.id ?? safeRecord.student_id ?? null,
    rollNumber,
    fullName,
    course,
    isBtc,
    batch,
    batchCode,
    batchStatus,
    courseAndBatch,
    phone: String(safeRecord.phone || safeRecord.mobile || '—').trim() || '—',
    email: String(safeRecord.email || '').trim(),
    district: String(safeRecord.district || '—').trim() || '—',
  };
};