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
  education: ['education_level', 'education_institution', 'education_year'],
  ministry: ['photo', 'document'],
};

// Strips empty or synthetic guest session emails (e.g., "anon_...")
export function sanitizeStudentEmail(rawEmail) {
  const val = String(rawEmail || '').trim();
  if (!val || /^anon_/i.test(val)) return '';
  return val;
}

export function isExtendedCourse(courseValue) {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
}

function calculateCompletedAge(dobString) {
  if (!dobString) return null;
  const parts = String(dobString).trim().split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dob = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dob.getTime())) return null;

  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const mDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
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
    return {
      error: `${labelEn} must be ${limitStr} or smaller.`,
      popup: {
        variant: 'danger',
        title: 'File Size Limit Exceeded',
        secondaryTitle: 'ఫైల్ పరిమాణ పరిమితి మించిపోయింది',
        message: `${labelEn} must be ${limitStr} or smaller.`,
        secondaryMessage: `${labelTe} ${limitStr} లోపు ఉండాలి.`,
        confirmLabel: 'OK / సరే',
      },
    };
  }

  if (typeof totalMaxBytes === 'number' && file.size + otherFileBytes > totalMaxBytes) {
    const totalStr = formatFileSize(totalMaxBytes);
    return {
      error: `Combined upload size exceeds the ${totalStr} serverless limit.`,
      popup: {
        variant: 'danger',
        title: 'Combined Upload Limit Exceeded',
        secondaryTitle: 'మొత్తం అప్‌లోడ్ పరిమితి మించిపోయింది',
        message: `Combined upload size exceeds the ${totalStr} serverless limit.`,
        secondaryMessage: `ఫోటో మరియు డాక్యుమెంట్ మొత్తం పరిమాణం ${totalStr} లోపు ఉండాలి.`,
        confirmLabel: 'OK / సరే',
      },
    };
  }

  return null;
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
      } else {
        const derivedAge = calculateCompletedAge(dobRaw);
        const ageVal = derivedAge !== null ? derivedAge : Number(data.age);
        if (!Number.isFinite(ageVal) || ageVal < 18 || ageVal > 100) {
          sectionErrs.age = 'Applicant age must be between 18 and 100 years.';
        }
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
      if (!String(data.permanent_address || '').trim()) {
        sectionErrs.permanent_address = 'Permanent Address is mandatory.';
      }
      if (!String(data.town || '').trim()) {
        sectionErrs.town = 'Town is mandatory.';
      }
      if (!String(data.city || '').trim()) {
        sectionErrs.city = 'City is mandatory.';
      }
      if (!String(data.state || '').trim()) {
        sectionErrs.state = 'State is mandatory.';
      }
      if (!String(data.country || '').trim()) {
        sectionErrs.country = 'Country is mandatory.';
      }
      if (!/^\d{5,6}$/.test(String(data.pin_code || '').trim())) {
        sectionErrs.pin_code = 'A valid 5 or 6-digit Pin Code is mandatory.';
      }
    }
  }

  if (sectionKey === 'ministry') {
    const hasPhoto = Boolean(
      data.photo instanceof File || data.photo_url || data.photoUrl
    );
    if (!hasPhoto) {
      sectionErrs.photo = 'Passport Photo is mandatory.';
    }

    const hasDoc = Boolean(
      data.aadhar_card instanceof File ||
        data.aadhar_card_url ||
        data.education_document instanceof File ||
        data.education_doc_url
    );
    if (!hasDoc) {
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