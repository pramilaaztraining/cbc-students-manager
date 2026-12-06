/**
 * ============================================================================
 * @file StudentFormConstants.js
 * @description Shared constants, batch/course helpers, age calculation,
 *              admission decision normalization, dynamic spouse labels, roll
 *              number / ID formatting, and initial/reset state for student
 *              registration and directory management.
 * ============================================================================
 */

import { Country } from 'country-state-city';
import { API_BASE_URL } from '../../utils/api';

// Student honorific prefixes, courses, demographics, and ministry interest options
export const TITLE_OPTIONS = ['Bro.', 'Sis.'];
export const COURSE_OPTIONS = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
export const GENDER_OPTIONS = ['Male', 'Female'];
export const MARITAL_STATUS_OPTIONS = ['Single', 'Engaged', 'Married', 'Widowed'];
export const INTEREST_OPTIONS = ['Singing', 'Preaching', 'Testimony Sharing'];

// Default placeholder batch value for Guest / self-registering applicants whose
// batch will be assigned by Admin after application review & approval
export const PENDING_BATCH_VALUE = 'To Be Assigned';
export const PENDING_BATCH_LABEL = 'To Be Assigned by Office (New Applicant)';

// Batches 1–7 are closed for new student registrations; Batches 8–20 remain open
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

// Country options with India pinned at the top for student enrollment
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

// Returns true when the selected course is BTC (batch-tracked program)
export const isBtcCourse = (courseValue) =>
  String(courseValue || '').trim().toUpperCase() === 'BTC';

// Returns true if a batch label refers to a closed batch (Batches 1–7)
export const isBatchBlocked = (batchValue) => {
  const normalized = String(batchValue || '').trim();
  const match = normalized.match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  return BLOCKED_BATCH_NUMBERS.has(Number(match[1]));
};

// Returns true when batch is still awaiting office assignment
export const isPendingBatchAssignment = (batchValue) => {
  const normalized = String(batchValue || '').trim().toLowerCase();
  return !normalized || normalized === PENDING_BATCH_VALUE.toLowerCase() || normalized === 'tba';
};

// Returns true when a student record/state is admitted into an active batch
export const isStudentAdmitted = (record = {}) => {
  if (!record || typeof record !== 'object') return false;
  return Boolean(record.is_batch_admitted);
};

// Resolves effective office decision ('Approved' | 'Rejected' | 'Pending')
// so admitted students automatically show as 'Approved' unless explicitly 'Rejected'
export const resolveEffectiveOfficeDecision = (record = {}) => {
  const raw = String(record?.office_decision || '').trim();
  if (raw.toLowerCase() === 'rejected') return 'Rejected';
  if (isStudentAdmitted(record) || raw.toLowerCase() === 'approved') return 'Approved';
  return 'Pending';
};

// Returns true when the selected course requires extended student admission fields
export const isExtendedCourse = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

// Computes whole-year age from a YYYY-MM-DD date of birth string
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

// Resolves relative uploaded asset paths against API_BASE_URL when needed
export const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) {
    return url;
  }
  return `${API_BASE_URL || ''}${url.startsWith('/') ? url : `/${url}`}`;
};

// Returns Husband / Wife labels and validation messages based on student gender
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

// Joins title prefix, first name, and last name into a single display name
export const formatStudentFullName = (student = {}) =>
  [student.title_prefix, student.first_name, student.last_name]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ');

/**
 * Formats a student's roll number / ID:
 * - Prefers the persisted database `roll_no` (which resets to _01 per new batch).
 * - Fallback format if `roll_no` is not yet populated:
 *   - BTC (pending batch): BTC_NEW_<SEQ2>        -> e.g., BTC_NEW_01
 *   - BTC (assigned):      BTC_<BATCH2>_<SEQ2>     -> e.g., BTC_08_01
 *   - Other courses:       CBC_<COURSE>_<YEAR4>_<SEQ2> -> e.g., CBC_DTH_2026_01
 */
export const formatStudentRollNo = (student = {}, options = {}) => {
  if (!student || typeof student !== 'object') return '';

  // Prefer the database-persisted roll_no when available
  const storedRollNo = String(student.roll_no || '').trim();
  if (storedRollNo) {
    return storedRollNo.toUpperCase();
  }

  const { useYearForNonBtc = true } = options;
  const rawCourse = String(student.course || '').trim().toUpperCase();
  const isBtc = rawCourse === 'BTC';

  // Normalize course tokens (e.g., "M.Min / M.Div" -> "MDIV", "D.Th" -> "DTH")
  const courseToken =
    rawCourse
      .replace(/M\.MIN\s*\/\s*M\.DIV/i, 'MDIV')
      .replace(/[^A-Z0-9]/g, '') || 'STU';

  // Extract numeric batch portion and pad to 2 digits (e.g., "Batch 8" -> "08", pending -> "NEW")
  const batchMatch = String(student.batch || '').match(/(\d+)/);
  const batchToken = batchMatch
    ? String(Number(batchMatch[1])).padStart(2, '0')
    : 'NEW';

  // Derive 4-digit year token from admission/creation timestamp or current year
  const dateSource =
    student.admitted_at || student.created_at || new Date().toISOString();
  const parsedDate = new Date(dateSource);
  const yearToken = Number.isNaN(parsedDate.getTime())
    ? String(new Date().getFullYear())
    : String(parsedDate.getFullYear());

  // Use batch sequence if available, defaulting to 01 for a new batch
  const rawSeq = student.batch_serial ?? student.roll_seq ?? 1;
  const seqDigits = String(rawSeq).replace(/\D/g, '');
  const seqToken = seqDigits ? String(Number(seqDigits)).padStart(2, '0') : '01';

  if (isBtc) {
    return `BTC_${batchToken}_${seqToken}`;
  }

  return useYearForNonBtc
    ? `CBC_${courseToken}_${yearToken}_${seqToken}`
    : `CBC_${courseToken}_${batchToken}_${seqToken}`;
};

// Clean default state used when creating a new student record or canceling an edit
export const EMPTY_RESET_STATE = {
  id: null,
  roll_no: '',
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
  phone_country_code: '+91',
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
  qualifications: [
    { degree: '', institution: '', year: '' },
    { degree: '', institution: '', year: '' },
    { degree: '', institution: '', year: '' },
    { degree: '', institution: '', year: '' },
  ],
  how_did_you_know_cbc: '',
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