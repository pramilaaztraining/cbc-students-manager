/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentFormValidation.js
 * @description Frontend validation helpers for StudentFormScreen: contact
 *              sanitization, per-file & combined upload limit checks, and
 *              section/form validation rules aligned with backend
 *              `validateStudentMandatoryFields`.
 * ============================================================================
 */

import { formatFileSize } from './certificateVerifier';
import {
  MAX_ELIGIBLE_AGE,
  MIN_ELIGIBLE_AGE,
  calculateAgeFromDob,
  isExtendedCourse,
} from './StudentFormConstants';
import { validateEducationDetails } from './StudentEducationSection';

export { isExtendedCourse };

export const SECTION_ERROR_KEYS = {
  course: ['course', 'batch'],
  personal: [
    'title_prefix',
    'first_name',
    'date_of_birth',
    'age',
    'gender',
    'nationality',
    'mother_tongue',
    'occupation',
  ],
  family: ['father_name', 'mother_name', 'marital_status', 'spouse_name'],
  address: [
    'phone',
    'email',
    'country',
    'state',
    'district',
    'city',
    'town',
    'pin_code',
    'permanent_address',
  ],
  education: [
    'qualifications',
    'qualificationRowErrors',
    'education_level',
    'education_institution',
    'education_year',
  ],
  ministry: ['photo', 'document'],
};

export function sanitizeStudentEmail(rawEmail) {
  const val = String(rawEmail || '').trim();
  if (!val || /^anon_/i.test(val)) return '';
  return val;
}

export function hasSupportingDocument(data = {}) {
  return Boolean(
    data.aadhar_card instanceof File ||
      data.aadhar_card_url ||
      data.education_document instanceof File ||
      data.education_doc_url ||
      data.document_url ||
      data.supporting_doc_url
  );
}

export function hasPassportPhoto(data = {}) {
  return Boolean(
    data.photo instanceof File || data.photo_url || data.photoUrl || data.photoLink
  );
}

export function isAgeInRange(dobString, ageFallback) {
  const fromDob = calculateAgeFromDob(dobString);
  const ageVal =
    fromDob !== ''
      ? Number(fromDob)
      : ageFallback !== undefined && ageFallback !== null && String(ageFallback).trim() !== ''
        ? Number(ageFallback)
        : NaN;
  return (
    Number.isFinite(ageVal) &&
    ageVal >= MIN_ELIGIBLE_AGE &&
    ageVal <= MAX_ELIGIBLE_AGE
  );
}

export function getMandatoryFieldFlags(data = {}) {
  const extended = isExtendedCourse(data.course);
  const hasCourse = Boolean(String(data.course || '').trim());

  return {
    course: true,
    batch: hasCourse && !extended,
    title_prefix: true,
    first_name: true,
    phone: true,
    district: true,
    email: false,
    date_of_birth: extended,
    age: extended,
    mother_tongue: extended,
    gender: extended,
    nationality: extended,
    occupation: extended,
    marital_status: extended,
    permanent_address: extended,
    town: extended,
    city: extended,
    state: extended,
    country: extended,
    pin_code: extended,
    photo: true,
    document: true,
  };
}

function buildSizeLimitResult({ titleEn, titleTe, errorEn, msgTe }) {
  return {
    error: errorEn,
    popup: {
      variant: 'danger',
      title: titleEn,
      secondaryTitle: titleTe,
      message: errorEn,
      secondaryMessage: msgTe,
      confirmLabel: 'OK / సరే',
    },
  };
}

export function validateStudentUploadLimits({
  file,
  maxPerFileBytes,
  otherFileBytes = 0,
  totalMaxBytes,
  labelEn,
  labelTe,
}) {
  if (!file) return null;

  if (file.size > maxPerFileBytes) {
    const limitStr = formatFileSize(maxPerFileBytes);
    return buildSizeLimitResult({
      titleEn: 'File Size Limit Exceeded',
      titleTe: 'ఫైల్ పరిమాణ పరిమితి మించిపోయింది',
      errorEn: `${labelEn} must be ${limitStr} or smaller.`,
      msgTe: `${labelTe} ${limitStr} లోపు ఉండాలి.`,
    });
  }

  if (typeof totalMaxBytes === 'number' && file.size + otherFileBytes > totalMaxBytes) {
    const totalStr = formatFileSize(totalMaxBytes);
    return buildSizeLimitResult({
      titleEn: 'Combined Upload Limit Exceeded',
      titleTe: 'మొత్తం అప్‌లోడ్ పరిమితి మించిపోయింది',
      errorEn: `Combined upload size exceeds the ${totalStr} serverless limit.`,
      msgTe: `ఫోటో మరియు డాక్యుమెంట్ మొత్తం పరిమాణం ${totalStr} లోపు ఉండాలి.`,
    });
  }

  return null;
}

function isValidPostalCode(pinValue, countryName) {
  const trimmed = String(pinValue || '').trim();
  if (!trimmed) return false;
  const country = String(countryName || 'India').trim().toLowerCase();
  if (country === 'india' || country === 'united states') {
    return /^\d{5,6}$/.test(trimmed);
  }
  return /^[A-Za-z0-9\s-]{3,10}$/.test(trimmed);
}

// Option B: Matches backend validateStudentMandatoryFields before submitting.
export function getStudentSectionErrors(sectionKey, data = {}) {
  const sectionErrs = {};
  const course = String(data.course || '').trim();
  const extended = isExtendedCourse(course);

  if (sectionKey === 'course') {
    if (!course) {
      sectionErrs.course = 'Please select a Course.';
    } else if (!extended) {
      const batch = String(data.batch || '').trim();
      if (!batch || /^(pending|to be assigned|unassigned)/i.test(batch)) {
        sectionErrs.batch = 'Batch is mandatory for BTC.';
      }
    }
  }

  if (sectionKey === 'personal') {
    if (!String(data.title_prefix || '').trim()) {
      sectionErrs.title_prefix = 'Title is mandatory.';
    }
    const firstName = String(data.first_name || '').trim();
    if (!firstName || firstName.length < 2) {
      sectionErrs.first_name = 'First Name is mandatory.';
    }

    if (extended) {
      const dobRaw = String(data.date_of_birth || '').trim();
      if (!dobRaw) {
        sectionErrs.date_of_birth = `Date of Birth is mandatory for ${course}.`;
      } else if (!isAgeInRange(dobRaw, data.age)) {
        sectionErrs.age = `Applicant age must be between ${MIN_ELIGIBLE_AGE} and ${MAX_ELIGIBLE_AGE} years.`;
      }
      if (!String(data.mother_tongue || '').trim()) {
        sectionErrs.mother_tongue = 'Mother Tongue is mandatory.';
      }
      if (!String(data.gender || '').trim()) {
        sectionErrs.gender = 'Gender is mandatory.';
      }
      if (!String(data.nationality || '').trim()) {
        sectionErrs.nationality = 'Nationality is mandatory.';
      }
      if (!String(data.occupation || '').trim()) {
        sectionErrs.occupation = 'Your Occupation is mandatory.';
      }
    }
  }

  if (sectionKey === 'family') {
    if (extended && !String(data.marital_status || '').trim()) {
      sectionErrs.marital_status = 'Marital Status is mandatory.';
    }
  }

  if (sectionKey === 'address') {
    const digits = String(data.phone || '').replace(/\D/g, '');
    if (digits.length < 7) {
      sectionErrs.phone = 'A valid Phone Number (minimum 7 digits) is mandatory.';
    }

    const cleanEmail = sanitizeStudentEmail(data.email);
    if (cleanEmail !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      sectionErrs.email = 'Please enter a valid email address.';
    }

    if (!String(data.district || '').trim()) {
      sectionErrs.district = 'District is mandatory.';
    }

    if (extended) {
      const requiredAddr = [
        ['permanent_address', 'Permanent Address is mandatory.'],
        ['town', 'Town is mandatory.'],
        ['city', 'City is mandatory.'],
        ['state', 'State is mandatory.'],
        ['country', 'Country is mandatory.'],
      ];
      requiredAddr.forEach(([key, msg]) => {
        if (!String(data[key] || '').trim()) sectionErrs[key] = msg;
      });
      if (!isValidPostalCode(data.pin_code, data.country)) {
        sectionErrs.pin_code = 'Please enter a valid Pin / Postal Code.';
      }
    }
  }

  if (sectionKey === 'education') {
    const eduErrs = validateEducationDetails(data, {
      requireAtLeastOne: extended,
    });
    Object.assign(sectionErrs, eduErrs);
  }

  if (sectionKey === 'ministry') {
    if (!hasPassportPhoto(data)) sectionErrs.photo = 'Passport Photo is mandatory.';
    if (!hasSupportingDocument(data)) {
      sectionErrs.document = 'Supporting Document is mandatory.';
    }
  }

  return sectionErrs;
}

export function validateStudentForm(sectionTabs = [], data = {}) {
  const nextErrors = {};
  let firstInvalidTabKey = null;

  sectionTabs.forEach((tab) => {
    const tabErrs = getStudentSectionErrors(tab.key, data);
    if (Object.keys(tabErrs).length > 0) {
      Object.assign(nextErrors, tabErrs);
      if (!firstInvalidTabKey) firstInvalidTabKey = tab.key;
    }
  });

  return { errors: nextErrors, firstInvalidTabKey };
}

export function filterActiveSectionErrors(sectionTabs = [], data = {}, rawErrors = {}) {
  const { errors: activeErrors } = validateStudentForm(sectionTabs, data);
  if (!rawErrors || typeof rawErrors !== 'object') return activeErrors;

  const allowedKeys = new Set(Object.keys(activeErrors));
  const filtered = { ...activeErrors };

  Object.entries(rawErrors).forEach(([key, msg]) => {
    if (allowedKeys.has(key) && msg) {
      filtered[key] = msg;
    }
  });

  return filtered;
}