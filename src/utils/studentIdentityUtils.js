/**
 * ============================================================================
 * @file src/utils/studentIdentityUtils.js
 * @description Centralized student basic-details & identity helpers across
 *              the application.
 *
 *              Rules enforced everywhere:
 *              1. Prefer Roll Number over internal numeric/database ID.
 *              2. Keep Student Name and Roll Number separate (never joined
 *                 into a single combined string).
 *              3. Apply Batch display and formatting exclusively to BTC via
 *                 courseBatchUtils.
 * ============================================================================
 */

import { formatCourseAndBatch, getDisplayBatch, isBtcCourse } from './courseBatchUtils';

/**
 * Resolves a student's roll number from common record field names.
 * Falls back to `id` / `student_id` only when no roll number exists yet.
 *
 * @param {object|null|undefined} record
 * @param {string} [fallback='—']
 * @returns {string}
 */
export const getStudentRollNumber = (record, fallback = '—') => {
    if (!record || typeof record !== 'object') return fallback;

    const rollCandidates = [
        record.roll_number,
        record.rollNumber,
        record.batch_roll_number,
        record.student_roll_number,
        record.roll_no,
        record.rollNo,
    ];

    for (const candidate of rollCandidates) {
        if (candidate !== undefined && candidate !== null && String(candidate).trim() !== '') {
            return String(candidate).trim();
        }
    }

    if (record.id !== undefined && record.id !== null && String(record.id).trim() !== '') {
        return String(record.id).trim();
    }

    if (
        record.student_id !== undefined &&
        record.student_id !== null &&
        String(record.student_id).trim() !== ''
    ) {
        return String(record.student_id).trim();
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

    const combinedParts = [record.title_prefix, record.first_name, record.last_name]
        .map((part) => (part ? String(part).trim() : ''))
        .filter(Boolean)
        .join(' ');

    if (combinedParts) return combinedParts;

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