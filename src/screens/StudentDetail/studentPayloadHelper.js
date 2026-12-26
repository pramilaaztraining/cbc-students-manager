/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentPayloadHelper.js
 * @description Payload builders for StudentFormScreen: prepares DB-ready
 *              extended-field payloads and multipart FormData submissions for
 *              creating or updating student records.
 * ============================================================================
 */

import {
  isBtcCourse,
  isExtendedCourse,
  PENDING_BATCH_VALUE,
  resolveAdmissionStatusMeta,
} from './StudentFormConstants';
import { sanitizeStudentEmail } from './studentFormValidation';

export { sanitizeStudentEmail };

export function buildExtendedFieldsPayload(formData, isEditing) {
  const isBtc = isBtcCourse(formData.course);
  const isExtended = isExtendedCourse(formData.course);

  const normalizedQualifications = Array.isArray(formData.qualifications)
    ? formData.qualifications
    : [];

  return {
    title_prefix: formData.title_prefix || '',
    first_name: formData.first_name || '',
    last_name: formData.last_name || '',
    date_of_birth: formData.date_of_birth || null,
    age: formData.age === '' ? null : Number(formData.age),
    mother_tongue: formData.mother_tongue || '',
    other_languages: formData.other_languages || '',
    gender: formData.gender || '',
    permanent_address: formData.permanent_address || '',
    town: formData.town || '',
    city: formData.city || '',
    district: formData.district || '',
    state: formData.state || '',
    country: formData.country || 'India',
    phone_country_code: formData.phone_country_code || '+91',
    nationality:
      formData.nationality || (isEditing || isExtended ? 'Indian' : ''),
    father_name: formData.father_name || '',
    mother_name: formData.mother_name || '',
    marital_status: formData.marital_status || '',
    spouse_name: formData.spouse_name || '',
    spouse_occupation: formData.spouse_occupation || '',
    children_count:
      formData.children_count === '' || formData.children_count === undefined
        ? isEditing
          ? null
          : '0'
        : String(formData.children_count),
    occupation: formData.occupation || '',
    qualifications: normalizedQualifications,
    how_did_you_know_cbc: formData.how_did_you_know_cbc || '',
    office_application_received: formData.office_application_received || null,
    office_application_fee_received:
      formData.office_application_fee_received || '',
    office_photograph_received: formData.office_photograph_received || '',
    office_reviewed_by: formData.office_reviewed_by || '',
    office_decision: formData.office_decision || 'Pending',
    office_decision_date: formData.office_decision_date || null,
    office_remarks: formData.office_remarks || '',
    admission_status_id: formData.admission_status_id || null,
    admission_status_code: formData.admission_status_code || '',
    status_remarks: formData.status_remarks || '',
    interest: Array.isArray(formData.interest) ? formData.interest : [],
    ministry_experience_years:
      formData.ministry_experience_years === '' ||
      formData.ministry_experience_years === undefined
        ? null
        : Number(formData.ministry_experience_years),
    batch: isBtc
      ? formData.batch || ''
      : formData.batch || PENDING_BATCH_VALUE,
    batch_id: isBtc ? formData.batch_id || null : null,
    course_id: formData.course_id || null,
  };
}

export function buildStudentFormData({
  formData,
  isEditing,
  isAdmin,
  admissionStatuses = [],
  photoFile,
  docFile,
}) {
  const payload = new FormData();
  const isBtc = isBtcCourse(formData.course);
  const resolvedBatch = isBtc
    ? formData.batch || ''
    : formData.batch || PENDING_BATCH_VALUE;

  const resolvedStatusMeta = resolveAdmissionStatusMeta(
    formData,
    admissionStatuses
  );

  payload.append('title_prefix', formData.title_prefix || '');
  payload.append('first_name', formData.first_name || '');
  payload.append('last_name', formData.last_name || '');

  const cleanEmail = sanitizeStudentEmail(formData.email);
  if (cleanEmail) {
    payload.append('email', cleanEmail);
  }

  payload.append('course', formData.course || '');
  if (formData.course_id) {
    payload.append('course_id', String(formData.course_id));
  }
  payload.append('batch', resolvedBatch);
  if (isBtc && formData.batch_id) {
    payload.append('batch_id', String(formData.batch_id));
  }
  payload.append('district', formData.district || '');
  payload.append('state', formData.state || '');
  payload.append('country', formData.country || 'India');
  payload.append('phone', formData.phone || '');
  payload.append('phone_country_code', formData.phone_country_code || '+91');
  payload.append(
    'interest',
    JSON.stringify(Array.isArray(formData.interest) ? formData.interest : [])
  );
  payload.append(
    'ministry_experience_years',
    formData.ministry_experience_years === '' ||
      formData.ministry_experience_years === undefined
      ? ''
      : String(formData.ministry_experience_years)
  );

  if (isAdmin) {
    payload.append('office_decision', formData.office_decision || 'Pending');
    payload.append(
      'office_application_received',
      formData.office_application_received || ''
    );
    payload.append(
      'office_application_fee_received',
      formData.office_application_fee_received || ''
    );
    payload.append(
      'office_photograph_received',
      formData.office_photograph_received || ''
    );
    payload.append('office_reviewed_by', formData.office_reviewed_by || '');
    payload.append('office_decision_date', formData.office_decision_date || '');
    payload.append('office_remarks', formData.office_remarks || '');

    const targetStatusId =
      formData.admission_status_id || resolvedStatusMeta?.id || '';
    const targetStatusCode =
      formData.admission_status_code || resolvedStatusMeta?.code || '';

    if (targetStatusId) {
      payload.append('admission_status_id', String(targetStatusId));
    }
    if (targetStatusCode) {
      payload.append('admission_status_code', String(targetStatusCode));
    }
    if (formData.status_remarks !== undefined) {
      payload.append('status_remarks', formData.status_remarks || '');
    }
  }

  payload.append(
    'extended_fields',
    JSON.stringify(buildExtendedFieldsPayload(formData, isEditing))
  );

  if (photoFile instanceof File) {
    payload.append('photo', photoFile);
  }
  if (docFile instanceof File) {
    payload.append('aadhar_card', docFile);
    payload.append('education_document', docFile);
  }

  return payload;
}

export function buildOfficeUsePayload(formData = {}, admissionStatuses = []) {
  const resolvedStatusMeta = resolveAdmissionStatusMeta(
    formData,
    admissionStatuses
  );

  return {
    office_decision: formData.office_decision || 'Pending',
    office_application_received: formData.office_application_received || null,
    office_application_fee_received:
      formData.office_application_fee_received || '',
    office_photograph_received: formData.office_photograph_received || '',
    office_reviewed_by: formData.office_reviewed_by || '',
    office_decision_date: formData.office_decision_date || null,
    office_remarks: formData.office_remarks || '',
    admission_status_id:
      formData.admission_status_id || resolvedStatusMeta?.id || null,
    admission_status_code:
      formData.admission_status_code || resolvedStatusMeta?.code || '',
    status_remarks: formData.status_remarks || '',
  };
}