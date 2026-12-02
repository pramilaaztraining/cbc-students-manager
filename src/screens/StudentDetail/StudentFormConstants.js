/**
 * ============================================================================
 * @file studentFormConstants.js
 * @description Lookup constants, validation helpers, and reset defaults for
 *              Section 1: Initial Student Detail Creation & Directory.
 * ============================================================================
 */

import { Country } from 'country-state-city';
import { API_BASE_URL } from '../../utils/api';

export const TITLE_OPTIONS = ['Bro.', 'Sis.', 'Pr.', 'Rev.', 'Mr.', 'Mrs.', 'Ms.'];
export const COURSE_OPTIONS = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
export const GENDER_OPTIONS = ['Male', 'Female'];
export const MARITAL_STATUS_OPTIONS = ['Single', 'Engaged', 'Married', 'Widowed'];
export const INTEREST_OPTIONS = ['Singing', 'Preaching', 'Testimony Sharing'];

/** Batches 1–7 are closed to new registrations; Batches 8–20 remain open */
export const BLOCKED_BATCH_NUMBERS = new Set([1, 2, 3, 4, 5, 6, 7]);

export const ALL_BATCH_ITEMS = Array.from({ length: 20 }, (_, i) => {
  const num = i + 1;
  const label = `Batch ${num}`;
  return {
    value: label,
    label,
    isBlocked: BLOCKED_BATCH_NUMBERS.has(num),
  };
});

/** Country options with India pinned at the top */
export const COUNTRY_SELECT_OPTIONS = (() => {
  const all = Country.getAllCountries().map((c) => ({
    value: c.name,
    label: c.name,
    isoCode: c.isoCode,
  }));
  const india = all.find((c) => c.isoCode === 'IN');
  const others = all.filter((c) => c.isoCode !== 'IN');
  return india ? [india, ...others] : all;
})();

export const isBatchBlocked = (batchValue) => {
  const normalized = String(batchValue || '').trim();
  const match = normalized.match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  return BLOCKED_BATCH_NUMBERS.has(Number(match[1]));
};

export const isExtendedCourse = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

export const calculateAgeFromDob = (dobString) => {
  if (!dobString) return '';
  const parts = String(dobString).trim().split('-');
  if (parts.length !== 3) return '';
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dob = new Date(year, month, day);
  if (Number.isNaN(dob.getTime())) return '';

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
};

export const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) {
    return url;
  }
  return `${API_BASE_URL || ''}${url.startsWith('/') ? url : `/${url}`}`;
};

/** Returns dynamic Husband / Wife labels based on selected Gender */
export const getSpouseFieldLabels = (genderValue) => {
  const g = String(genderValue || '').trim().toLowerCase();
  if (g === 'female') {
    return {
      nameLabel: "Husband's Name",
      namePlaceholder: "Enter husband's full name...",
      occLabel: "Husband's Occupation",
      occPlaceholder: "Enter husband's occupation...",
      requiredMsg: "Husband's Name is required.",
    };
  }
  if (g === 'male') {
    return {
      nameLabel: "Wife's Name",
      namePlaceholder: "Enter wife's full name...",
      occLabel: "Wife's Occupation",
      occPlaceholder: "Enter wife's occupation...",
      requiredMsg: "Wife's Name is required.",
    };
  }
  return {
    nameLabel: 'Husband / Wife Name',
    namePlaceholder: "Enter husband or wife's full name...",
    occLabel: 'Husband / Wife Occupation',
    occPlaceholder: "Enter husband or wife's occupation...",
    requiredMsg: 'Husband / Wife Name is required.',
  };
};

export const EMPTY_RESET_STATE = {
  id: null,
  title_prefix: '',
  first_name: '',
  last_name: '',
  email: '',
  course: '',
  batch: '',
  district: '',
  state: '',
  country: 'India',
  phone: '',
  date_of_birth: '',
  age: '',
  mother_tongue: '',
  other_languages: '',
  gender: '',
  permanent_address: '',
  town: '',
  city: '',
  pin_code: '',
  nationality: 'Indian',
  father_name: '',
  mother_name: '',
  marital_status: '',
  spouse_name: '',
  spouse_occupation: '',
  children_count: '0',
  occupation: '',
  office_application_received: '',
  office_application_fee_received: '',
  office_photograph_received: '',
  office_reviewed_by: '',
  office_decision: 'Pending',
  office_decision_date: '',
  office_remarks: '',
  interest: [],
  photo: null,
  photoLink: '',
  photoUrl: '',
  photo_url: '',
  supporting_doc_type: 'document',
  aadhar_card: null,
  aadhar_card_url: '',
  education_document: null,
  education_doc_url: '',
  is_batch_admitted: false,
  admitted_at: null,
  evaluations: [],
};