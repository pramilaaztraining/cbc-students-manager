/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentPayloadHelper.js
 * @description Helpers for sanitizing student contact fields, safely serializing
 *              qualifications without double-encoding, and constructing
 *              extended admission & office-use payloads.
 * ============================================================================
 */

import {
  isExtendedCourse,
  calculateAgeFromDob,
} from './StudentFormConstants';

// Strips empty or synthetic guest session emails (e.g., "anon_...")
export function sanitizeStudentEmail(rawEmail) {
  const val = String(rawEmail || '').trim();
  if (!val || /^anon_/i.test(val)) return '';
  return val;
}

// Normalizes array or JSON-string qualifications into a single-encoded JSON array string
function serializeQualifications(rawQualifications) {
  if (Array.isArray(rawQualifications)) {
    return JSON.stringify(rawQualifications);
  }
  if (typeof rawQualifications === 'string') {
    const trimmed = rawQualifications.trim();
    if (!trimmed) return '[]';
    try {
      const parsed = JSON.parse(trimmed);
      return JSON.stringify(Array.isArray(parsed) ? parsed : []);
    } catch {
      return '[]';
    }
  }
  return '[]';
}

// Builds course-aware personal, family, address, and academic payload fields
// while preserving existing values on edit/course changes.
export function buildExtendedFieldsPayload(targetData = {}) {
  const serializedQuals = serializeQualifications(targetData.qualifications);
  const isEditingExisting = Boolean(targetData.id);
  const maritalStatus = String(targetData.marital_status || '').trim();
  const hasSpouse = ['Married', 'Widowed'].includes(maritalStatus);
  const derivedAge = calculateAgeFromDob(targetData.date_of_birth);

  const resolvedAge =
    derivedAge !== ''
      ? derivedAge
      : targetData.age !== undefined && targetData.age !== null
        ? String(targetData.age)
        : '';

  const resolvedChildrenCount =
    targetData.children_count !== undefined &&
    targetData.children_count !== null &&
    String(targetData.children_count).trim() !== ''
      ? String(targetData.children_count)
      : isEditingExisting
        ? ''
        : '0';

  const basePayload = {
    date_of_birth: targetData.date_of_birth || '',
    age: resolvedAge,
    mother_tongue: targetData.mother_tongue || '',
    other_languages: targetData.other_languages || '',
    gender: targetData.gender || '',
    permanent_address: targetData.permanent_address || '',
    town: targetData.town || '',
    city: targetData.city || '',
    state: targetData.state || '',
    country: targetData.country || 'India',
    pin_code: targetData.pin_code || '',
    nationality: targetData.nationality || (isEditingExisting ? '' : 'Indian'),
    father_name: targetData.father_name || '',
    mother_name: targetData.mother_name || '',
    marital_status: maritalStatus,
    spouse_name:
      hasSpouse || isEditingExisting ? targetData.spouse_name || '' : '',
    spouse_occupation:
      hasSpouse || isEditingExisting ? targetData.spouse_occupation || '' : '',
    children_count: resolvedChildrenCount,
    occupation: targetData.occupation || '',
    qualifications: serializedQuals,
    how_did_you_know_cbc: targetData.how_did_you_know_cbc || '',
  };

  if (!isExtendedCourse(targetData.course)) {
    return {
      ...basePayload,
      nationality: isEditingExisting ? basePayload.nationality : '',
    };
  }

  return {
    ...basePayload,
    nationality: targetData.nationality || 'Indian',
  };
}

// Builds admin-only office review fields when the caller has the admin role
export function buildOfficeUsePayload(targetData = {}, userRole) {
  if (userRole !== 'admin') {
    return {};
  }
  return {
    office_application_received: targetData.office_application_received || '',
    office_application_fee_received: targetData.office_application_fee_received || '',
    office_photograph_received: targetData.office_photograph_received || '',
    office_reviewed_by: targetData.office_reviewed_by || '',
    office_decision: targetData.office_decision || 'Pending',
    office_decision_date: targetData.office_decision_date || '',
    office_remarks: targetData.office_remarks || '',
  };
}