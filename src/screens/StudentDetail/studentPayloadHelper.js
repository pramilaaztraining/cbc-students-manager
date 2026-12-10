/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentPayloadHelper.js
 * @description Helpers for sanitizing student contact fields and constructing
 *              extended admission & office-use payloads.
 * ============================================================================
 */

import {
  isExtendedCourse,
  calculateAgeFromDob,
} from './StudentFormConstants';

export function sanitizeStudentEmail(rawEmail) {
  const val = String(rawEmail || '').trim();
  if (!val || /^anon_/i.test(val)) return '';
  return val;
}

export function buildExtendedFieldsPayload(targetData) {
  if (!isExtendedCourse(targetData.course)) {
    return {
      date_of_birth: '',
      age: '',
      mother_tongue: '',
      other_languages: '',
      gender: '',
      permanent_address: targetData.permanent_address || '',
      town: targetData.town || '',
      city: targetData.city || '',
      state: targetData.state || '',
      country: targetData.country || 'India',
      pin_code: targetData.pin_code || '',
      nationality: '',
      father_name: '',
      mother_name: '',
      marital_status: '',
      spouse_name: '',
      spouse_occupation: '',
      children_count: '0',
      occupation: '',
      qualifications: JSON.stringify(targetData.qualifications || []),
      how_did_you_know_cbc: targetData.how_did_you_know_cbc || '',
    };
  }

  const hasSpouse = ['Married', 'Engaged', 'Widowed'].includes(
    String(targetData.marital_status || '').trim()
  );
  const derivedAge = calculateAgeFromDob(targetData.date_of_birth);

  return {
    date_of_birth: targetData.date_of_birth || '',
    age:
      derivedAge !== ''
        ? derivedAge
        : targetData.age !== undefined && targetData.age !== null
          ? String(targetData.age)
          : '',
    mother_tongue: targetData.mother_tongue || '',
    other_languages: targetData.other_languages || '',
    gender: targetData.gender || '',
    permanent_address: targetData.permanent_address || '',
    town: targetData.town || '',
    city: targetData.city || '',
    state: targetData.state || '',
    country: targetData.country || 'India',
    pin_code: targetData.pin_code || '',
    nationality: targetData.nationality || 'Indian',
    father_name: targetData.father_name || '',
    mother_name: targetData.mother_name || '',
    marital_status: targetData.marital_status || '',
    spouse_name: hasSpouse ? targetData.spouse_name || '' : '',
    spouse_occupation: hasSpouse ? targetData.spouse_occupation || '' : '',
    children_count:
      targetData.children_count !== undefined && targetData.children_count !== null
        ? String(targetData.children_count)
        : '0',
    occupation: targetData.occupation || '',
    qualifications: JSON.stringify(targetData.qualifications || []),
    how_did_you_know_cbc: targetData.how_did_you_know_cbc || '',
  };
}

export function buildOfficeUsePayload(targetData, userRole) {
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