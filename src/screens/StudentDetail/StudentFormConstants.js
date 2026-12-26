/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentFormConstants.js
 * @description Shared constants, runtime DB-backed catalog registries,
 *              admission lifecycle helpers, course eligibility evaluators, DOB &
 *              age helpers, media URL resolvers, roll-number formatters, and
 *              initial reset state used across StudentFormScreen,
 *              EligibilityGate, and StudentDirectoryTable. Zero inline CSS.
 *              Strictly DB-driven: no hardcoded course eligibility or fees.
 * ============================================================================
 */

import { Country } from 'country-state-city';
import { API_BASE_URL } from '../../utils/api';

let runtimeCourses = [];
let runtimeCourseEligibilityRules = {};
let runtimeClosedBatchKeys = new Set();
let runtimeBatchItems = [];
let runtimeAdmissionStatuses = [];

const normalizeKey = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const replaceArrayInPlace = (target, items) => {
  if (Array.isArray(target)) {
    target.splice(0, target.length, ...items);
  }
  return items;
};

const parseCalendarIsoDate = (dobString) => {
  if (!dobString) return null;
  const match = String(dobString)
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dob = new Date(year, month - 1, day);

  if (
    Number.isNaN(dob.getTime()) ||
    dob.getFullYear() !== year ||
    dob.getMonth() !== month - 1 ||
    dob.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day, date: dob };
};

export const setRuntimeCourseCatalog = (courses = []) => {
  runtimeCourses = Array.isArray(courses)
    ? courses
        .map((c, idx) => {
          const courseName = String(
            c?.course_name || c?.code || c?.course_code || c?.track_key || ''
          ).trim();
          if (!courseName) return null;
          return {
            id: Number(c?.course_id ?? c?.id) || null,
            code: String(c?.code || courseName).trim(),
            course_name: courseName,
            title: String(c?.title || '').trim(),
            track_key: String(c?.track_key || '').trim(),
            has_batches:
              typeof c?.has_batches === 'boolean' ? c.has_batches : undefined,
            sort_order:
              typeof c?.sort_order === 'number' ? c.sort_order : idx,
          };
        })
        .filter(Boolean)
    : [];
};

export const setRuntimeEligibilityRules = (rules = {}) => {
  runtimeCourseEligibilityRules =
    rules && typeof rules === 'object' ? { ...rules } : {};
};

export const setRuntimeBatchCatalog = (batches = []) => {
  const closed = new Set();
  const items = [];
  const seen = new Set();

  (Array.isArray(batches) ? batches : []).forEach((b) => {
    if (!b || typeof b !== 'object') return;
    const status = String(b.status || b.batch_status || '').trim().toLowerCase();
    const isClosed =
      b.is_closed === true ||
      b.is_active === false ||
      ['closed', 'inactive', 'archived', 'completed'].includes(status);

    const label = String(
      b.batch_name || b.batch || b.batch_code || b.name || ''
    ).trim();

    if (isClosed) {
      [b.batch_name, b.batch, b.batch_code, b.name]
        .map((v) => String(v || '').trim().toLowerCase())
        .filter(Boolean)
        .forEach((k) => closed.add(k));
    }

    if (label && !seen.has(label.toLowerCase())) {
      seen.add(label.toLowerCase());
      items.push({
        id: Number(b.id ?? b.batch_id) || null,
        value: label,
        label,
        isBlocked: isClosed,
      });
    }
  });

  runtimeClosedBatchKeys = closed;
  runtimeBatchItems = replaceArrayInPlace(ALL_BATCH_ITEMS, items);
};

export const setRuntimeAdmissionStatuses = (statuses = []) => {
  const normalized = Array.isArray(statuses)
    ? statuses
        .filter((s) => s && typeof s === 'object')
        .map((s, idx) => ({
          ...s,
          id: Number(s.id) || null,
          code: String(s.code || '').trim().toUpperCase(),
          label_en: String(s.label_en || s.label || s.code || '').trim(),
          label_te: String(s.label_te || '').trim(),
          description: String(s.description || '').trim(),
          badge_variant: String(s.badge_variant || 'neutral').trim(),
          step_order: Number(s.step_order ?? s.id ?? idx + 1),
          can_access_portal: Boolean(s.can_access_portal),
          can_take_exam: Boolean(s.can_take_exam),
          is_read_only: Boolean(s.is_read_only),
          is_active: s.is_active === false ? false : true,
        }))
        .sort((a, b) => a.step_order - b.step_order)
    : [];

  runtimeAdmissionStatuses = replaceArrayInPlace(
    DEFAULT_ADMISSION_STATUSES,
    normalized
  );
};

export const getAdmissionStatuses = () => runtimeAdmissionStatuses;
export const getBatchItems = () => runtimeBatchItems;

const findRuntimeCourse = (courseValue) => {
  const target = normalizeKey(courseValue);
  if (!target) return null;
  return (
    runtimeCourses.find((c) =>
      [c.course_name, c.code, c.track_key]
        .map(normalizeKey)
        .filter(Boolean)
        .includes(target)
    ) || null
  );
};

const findStatusByCode = (catalog, code) => {
  const target = String(code || '').trim().toUpperCase();
  if (!target) return null;
  return (
    catalog.find((s) => String(s.code || '').trim().toUpperCase() === target) ||
    null
  );
};

const findStatusById = (catalog, id) => {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  return catalog.find((s) => Number(s.id) === numId) || null;
};

const buildFallbackStatusMeta = (code, record = {}) => {
  const normalizedCode = String(code || '').trim().toUpperCase();
  return {
    id: Number(record?.admission_status_id) || null,
    code: normalizedCode,
    label_en:
      String(record?.admission_status_en || '').trim() ||
      normalizedCode.replace(/_/g, ' '),
    label_te: String(record?.admission_status_te || '').trim(),
    badge_variant: 'neutral',
    step_order: Number(record?.step_order) || 0,
    can_access_portal: Boolean(record?.can_access_portal),
    can_take_exam: Boolean(record?.can_take_exam),
    is_read_only: Boolean(record?.is_read_only),
  };
};

export const TITLE_OPTIONS = ['Bro.', 'Sis.'];
export const getCourseOptions = () => runtimeCourses.map((c) => c.course_name);
export const COURSE_OPTIONS = [];

export const formatCourseNameOnly = (courseCode = '') => {
  const raw = String(courseCode || '').trim();
  if (!raw) return '—';
  const matched = findRuntimeCourse(raw);
  return matched?.course_name || raw;
};

export const GENDER_OPTIONS = ['Male', 'Female'];
export const MARITAL_STATUS_OPTIONS = ['Single', 'Engaged', 'Married', 'Widowed'];
export const INTEREST_OPTIONS = ['Singing', 'Preaching', 'Testimony Sharing'];

export const MIN_ELIGIBLE_AGE = 18;
export const MAX_ELIGIBLE_AGE = 100;
export const MIN_VALID_DOB_YEAR = new Date().getFullYear() - MAX_ELIGIBLE_AGE;
export const MAX_MINISTRY_YEARS_EXCLUSIVE = 90;

function formatIsoDateOffsetYears(yearsAgo, dayOffset = 0) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - yearsAgo);
  d.setDate(d.getDate() + dayOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const getMaxEligibleDob = ({ strictOver18 = false } = {}) =>
  formatIsoDateOffsetYears(MIN_ELIGIBLE_AGE, strictOver18 ? -1 : 0);

export const getMinEligibleDob = () =>
  formatIsoDateOffsetYears(MAX_ELIGIBLE_AGE, 0);

export const COURSE_ELIGIBILITY_RULES = runtimeCourseEligibilityRules;
export const DEFAULT_ADMISSION_STATUSES = [];
export const PENDING_BATCH_VALUE = 'To Be Assigned';
export const PENDING_BATCH_LABEL = 'To Be Assigned by Office (New Applicant)';
export const ALL_BATCH_ITEMS = [];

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

export const isBtcCourse = (courseValue) => {
  const matched = findRuntimeCourse(courseValue);
  if (matched && typeof matched.has_batches === 'boolean') {
    return matched.has_batches;
  }
  return normalizeKey(courseValue) === 'btc';
};

export const isBatchBlocked = (batchValue) => {
  const key = String(batchValue || '').trim().toLowerCase();
  if (!key) return false;
  return runtimeClosedBatchKeys.has(key);
};

export const isPendingBatchAssignment = (batchValue) => {
  const normalized = String(batchValue || '').trim().toLowerCase();
  return (
    !normalized ||
    normalized === PENDING_BATCH_VALUE.toLowerCase() ||
    normalized === 'tba'
  );
};

export const isExtendedCourse = (courseValue) => {
  const normalized = normalizeKey(courseValue);
  return Boolean(normalized && !isBtcCourse(courseValue));
};

/**
 * Looks up course eligibility strictly from the DB-backed runtime registry
 * (`public.courses` joined with `public.course_fee_schedules`).
 * No hardcoded course rules or fees are kept in client code.
 */
export const getCourseEligibilityRule = (course = '') => {
  const target = normalizeKey(course);
  if (!target) return null;

  const entries = Object.entries(runtimeCourseEligibilityRules);
  const exact = entries.find(([key]) => normalizeKey(key) === target);
  if (exact) return exact[1];

  const fuzzy = entries.find(([key]) => {
    const k = normalizeKey(key);
    return k && (k.startsWith(target) || target.startsWith(k));
  });
  return fuzzy ? fuzzy[1] : null;
};

export const isStudentAdmitted = (
  record = {},
  statusCatalog = runtimeAdmissionStatuses
) => {
  if (!record || typeof record !== 'object') return false;
  if (record.is_batch_admitted) return true;

  const catalog = Array.isArray(statusCatalog) ? statusCatalog : [];
  const matched =
    findStatusById(catalog, record.admission_status_id) ||
    findStatusByCode(catalog, record.admission_status_code);

  if (matched) {
    if (matched.code === 'ON_HOLD' || matched.code === 'DOCS_REQUIRED') return false;
    if (matched.can_access_portal || matched.is_read_only) return true;
    if (matched.step_order >= 4 && matched.code !== 'ON_HOLD') return true;
  }

  const code = String(record.admission_status_code || '').trim().toUpperCase();
  if (
    [
      'ADMITTED_FEE_PENDING',
      'ACTIVE_ENROLLED',
      'EXAM_ELIGIBLE',
      'EXAM_COMPLETED',
      'GRADUATION_CLEARED',
      'PASSED_OUT',
    ].includes(code)
  ) {
    return true;
  }

  const decision = String(record.office_decision || '').trim().toLowerCase();
  return decision === 'approved' && code !== 'ON_HOLD' && code !== 'DOCS_REQUIRED';
};

export const resolveAdmissionStatusMeta = (
  record = {},
  statusCatalog = runtimeAdmissionStatuses
) => {
  const catalog = Array.isArray(statusCatalog) ? statusCatalog : [];
  const decision = String(record?.office_decision || '').trim().toLowerCase();
  const rawCode = String(record?.admission_status_code || '').trim().toUpperCase();
  const matchedById = findStatusById(catalog, record?.admission_status_id);
  const matchedByCode = findStatusByCode(catalog, rawCode);
  const currentMeta = matchedById || matchedByCode;

  if (decision === 'rejected') {
    return (
      findStatusByCode(catalog, 'ON_HOLD') ||
      buildFallbackStatusMeta('ON_HOLD', record)
    );
  }

  const isPreAdmissionStage =
    !currentMeta ||
    currentMeta.code === 'DRAFT' ||
    currentMeta.code === 'PENDING_ADMISSION' ||
    currentMeta.step_order <= 2;

  if ((decision === 'approved' || record?.is_batch_admitted) && isPreAdmissionStage) {
    const admittedCode = isExtendedCourse(record?.course)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    return (
      findStatusByCode(catalog, admittedCode) ||
      buildFallbackStatusMeta(admittedCode, record)
    );
  }

  if (currentMeta) return currentMeta;

  if (isStudentAdmitted(record, catalog)) {
    const fallbackCode = isExtendedCourse(record?.course)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    return (
      findStatusByCode(catalog, fallbackCode) ||
      buildFallbackStatusMeta(fallbackCode, record)
    );
  }

  return (
    findStatusByCode(catalog, 'PENDING_ADMISSION') ||
    buildFallbackStatusMeta('PENDING_ADMISSION', record)
  );
};

export const resolveEffectiveOfficeDecision = (
  record = {},
  statusCatalog = runtimeAdmissionStatuses
) => {
  const raw = String(record?.office_decision || '').trim();
  const code = String(record?.admission_status_code || '').trim().toUpperCase();
  if (raw.toLowerCase() === 'rejected' || code === 'ON_HOLD') return 'Rejected';
  if (isStudentAdmitted(record, statusCatalog) || raw.toLowerCase() === 'approved') {
    return 'Approved';
  }
  return 'Pending';
};

export const META_STATUS_FILTER_OPTIONS = [
  { value: 'ADMITTED', label: 'All Admitted', group: 'Quick Summary', adminOnly: false },
  { value: 'NOT_ADMITTED', label: 'All Pre-Admission', group: 'Quick Summary', adminOnly: false },
  { value: 'APPROVED', label: 'Approved', group: 'Office Review', adminOnly: false },
  { value: 'PENDING_REVIEW', label: 'Pending Review', group: 'Office Review', adminOnly: false },
  { value: 'REJECTED', label: 'Rejected', group: 'Office Review', adminOnly: false },
];

export const getStudentStatusFilterOptions = (
  statusCatalog = runtimeAdmissionStatuses,
  { includeMeta = true, includeInactive = false } = {}
) => {
  const rows = Array.isArray(statusCatalog) ? statusCatalog : [];

  const stageOptions = rows
    .filter((row) => includeInactive || row?.is_active !== false)
    .slice()
    .sort((a, b) => {
      const orderA = Number(a?.step_order ?? a?.id ?? Number.MAX_SAFE_INTEGER);
      const orderB = Number(b?.step_order ?? b?.id ?? Number.MAX_SAFE_INTEGER);
      return orderA - orderB;
    })
    .map((row, idx) => {
      const code = String(row?.code || '').trim().toUpperCase();
      const order = row?.step_order ?? row?.id ?? idx + 1;
      const labelEn = String(row?.label_en || row?.label || code).trim() || code;
      return {
        value: code,
        label: `${order}. ${labelEn}`,
        label_te: String(row?.label_te || '').trim(),
        group: 'Lifecycle Stage',
        adminOnly: Boolean(row?.admin_only),
      };
    });

  if (!includeMeta) return stageOptions;

  const [admittedOpt, notAdmittedOpt, ...reviewOpts] = META_STATUS_FILTER_OPTIONS;
  return [admittedOpt, notAdmittedOpt, ...stageOptions, ...reviewOpts].filter(
    Boolean
  );
};

export const STUDENT_STATUS_FILTER_OPTIONS = getStudentStatusFilterOptions();

export const matchesStudentStatusFilter = (
  row,
  statusFilter,
  statusCatalog = runtimeAdmissionStatuses
) => {
  if (!statusFilter || statusFilter === 'ALL') return true;
  const resolvedMeta = resolveAdmissionStatusMeta(row, statusCatalog);
  const rowStatusCode = String(resolvedMeta?.code || '').trim().toUpperCase();
  const admitted = isStudentAdmitted(row, statusCatalog);
  const decision = resolveEffectiveOfficeDecision(row, statusCatalog).toLowerCase();

  switch (statusFilter) {
    case 'ADMITTED':
      return admitted;
    case 'NOT_ADMITTED':
      return !admitted && rowStatusCode !== 'ON_HOLD';
    case 'APPROVED':
      return decision === 'approved';
    case 'PENDING_REVIEW':
      return decision === 'pending';
    case 'REJECTED':
      return decision === 'rejected';
    default:
      return rowStatusCode === String(statusFilter).trim().toUpperCase();
  }
};

export const calculateAgeFromDob = (dobString) => {
  const parsed = parseCalendarIsoDate(dobString);
  if (!parsed) return '';

  const { year, month, day } = parsed;
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() - (month - 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
};

export const getDobValidationError = (
  dobString,
  { requireAgeRange = true, strictOver18 = false } = {}
) => {
  const raw = String(dobString || '').trim();
  if (!raw) return 'Date of Birth is required.';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return 'Enter a valid Date of Birth (YYYY-MM-DD).';
  }

  const parsed = parseCalendarIsoDate(raw);
  if (!parsed) {
    return 'Enter a valid calendar Date of Birth.';
  }

  const minYear = new Date().getFullYear() - MAX_ELIGIBLE_AGE;
  const maxYear = new Date().getFullYear() - MIN_ELIGIBLE_AGE;

  if (parsed.year < minYear || parsed.year > maxYear) {
    return `Birth year must be between ${minYear} and ${maxYear} (ages ${MIN_ELIGIBLE_AGE}–${MAX_ELIGIBLE_AGE}).`;
  }

  if (requireAgeRange) {
    const age = Number(calculateAgeFromDob(raw));
    if (!Number.isFinite(age) || age < MIN_ELIGIBLE_AGE || age > MAX_ELIGIBLE_AGE) {
      return `Applicant age must be between ${MIN_ELIGIBLE_AGE} and ${MAX_ELIGIBLE_AGE} years.`;
    }
    if (strictOver18 && age <= 18) {
      return 'Applicant must be older than 18 years for this programme.';
    }
  }

  return '';
};

/**
 * Evaluates admission eligibility strictly from DB-supplied rules.
 */
export function evaluateCourseEligibility({
  course = '',
  dateOfBirth = '',
  ministryYears = '',
  eligibilityConfirmed = false,
  hasCertificate = false,
  isExistingRecord = false,
} = {}) {
  const normalizedCourse = String(course || '').trim();
  const rule = getCourseEligibilityRule(normalizedCourse);

  if (!normalizedCourse) {
    return {
      status: 'idle',
      eligible: false,
      rule: null,
      reasons: ['Please select a programme first.'],
      warnings: [],
    };
  }

  const reasons = [];
  const warnings = [];

  if (isExtendedCourse(normalizedCourse)) {
    const dobErr = getDobValidationError(dateOfBirth, { requireAgeRange: true });
    if (dobErr) reasons.push(dobErr);
  }

  const minReq = Number(rule?.minMinistryYears ?? rule?.min_ministry_years ?? 0);
  if (minReq > 0 || rule?.requiresMinistryExperience) {
    const rawYears = String(ministryYears ?? '').trim();
    const parsed = Number(rawYears);

    if (rawYears === '' || !/^\d+$/.test(rawYears) || !Number.isFinite(parsed)) {
      reasons.push(`Enter at least ${minReq} years of ministry experience (numbers only).`);
    } else if (parsed < minReq) {
      reasons.push(
        `At least ${minReq} years of ministry experience is required for ${rule?.label || normalizedCourse}.`
      );
    } else if (parsed >= MAX_MINISTRY_YEARS_EXCLUSIVE) {
      reasons.push(`Ministry experience must be less than ${MAX_MINISTRY_YEARS_EXCLUSIVE} years.`);
    }
  }

  const docLabel =
    rule?.certificateLabel ||
    rule?.supporting_doc_label ||
    'supporting eligibility certificate';

  if (!hasCertificate && !isExistingRecord) {
    reasons.push(`Upload your ${docLabel}.`);
  }

  if (!eligibilityConfirmed && !isExistingRecord) {
    reasons.push('Please tick the eligibility confirmation box to continue.');
  }

  return {
    status: reasons.length === 0 ? 'eligible' : 'ineligible',
    eligible: reasons.length === 0,
    rule,
    reasons,
    warnings,
  };
}

export const resolveMediaUrl = (url, options = {}) => {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^(javascript|vbscript|data:text\/html):/i.test(raw)) return '';

  let resolved = raw;
  if (
    !raw.startsWith('data:') &&
    !raw.startsWith('blob:') &&
    !/^https?:\/\//i.test(raw)
  ) {
    const originFallback =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin.replace(/\/+$/, '')
        : '';
    const cleanBase = String(API_BASE_URL || originFallback).replace(/\/+$/, '');
    resolved = `${cleanBase}${raw.startsWith('/') ? raw : `/${raw}`}`;
  }

  if (options?.cacheBust && !raw.startsWith('data:') && !raw.startsWith('blob:')) {
    const token = options.version || Date.now();
    const sep = resolved.includes('?') ? '&' : '?';
    resolved = `${resolved}${sep}v=${encodeURIComponent(token)}`;
  }

  return resolved;
};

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

export const formatStudentFullName = (student = {}) =>
  [student.title_prefix, student.first_name, student.last_name]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ');

export const formatStudentRollNo = (student = {}, options = {}) => {
  if (!student || typeof student !== 'object') return '';
  const storedRollNo = String(student.roll_no || '').trim();
  if (storedRollNo) return storedRollNo.toUpperCase();

  const { useYearForNonBtc = true } = options;
  const rawCourse = String(student.course || '').trim().toUpperCase();
  const isBtc = isBtcCourse(student.course);

  const courseToken =
    rawCourse
      .replace(/M\.MIN\s*\/\s*M\.DIV/i, 'MDIV')
      .replace(/[^A-Z0-9]/g, '') || 'STU';

  const batchMatch = String(student.batch || '').match(/(\d+)/);
  const batchToken = batchMatch
    ? String(Number(batchMatch[1])).padStart(2, '0')
    : 'NEW';

  const dateSource =
    student.admitted_at || student.created_at || new Date().toISOString();
  const parsedDate = new Date(dateSource);
  const yearToken = Number.isNaN(parsedDate.getTime())
    ? String(new Date().getFullYear())
    : String(parsedDate.getFullYear());

  const rawSeq = student.batch_serial ?? student.roll_seq ?? 1;
  const seqDigits = String(rawSeq).replace(/\D/g, '');
  const seqToken = seqDigits ? String(Number(seqDigits)).padStart(2, '0') : '01';

  if (isBtc) return `BTC_${batchToken}_${seqToken}`;
  return useYearForNonBtc
    ? `CBC_${courseToken}_${yearToken}_${seqToken}`
    : `CBC_${courseToken}_${batchToken}_${seqToken}`;
};

export const compareStudentsByCourseRollName = (a = {}, b = {}) => {
  const courseA = String(a.course || '').trim();
  const courseB = String(b.course || '').trim();

  const rankA = runtimeCourses.findIndex(
    (c) => normalizeKey(c.course_name) === normalizeKey(courseA)
  );
  const rankB = runtimeCourses.findIndex(
    (c) => normalizeKey(c.course_name) === normalizeKey(courseB)
  );

  const normalizedRankA = rankA === -1 ? runtimeCourses.length : rankA;
  const normalizedRankB = rankB === -1 ? runtimeCourses.length : rankB;

  if (normalizedRankA !== normalizedRankB) return normalizedRankA - normalizedRankB;

  const courseFallbackDiff = courseA.localeCompare(courseB, undefined, {
    sensitivity: 'base',
  });
  if (courseFallbackDiff !== 0) return courseFallbackDiff;

  const rollA = formatStudentRollNo(a, { useYearForNonBtc: true });
  const rollB = formatStudentRollNo(b, { useYearForNonBtc: true });
  const rollDiff = rollA.localeCompare(rollB, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
  if (rollDiff !== 0) return rollDiff;

  return formatStudentFullName(a).localeCompare(formatStudentFullName(b), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
};

export const EMPTY_RESET_STATE = {
  id: null,
  roll_no: '',
  title_prefix: '',
  first_name: '',
  last_name: '',
  email: '',
  course: '',
  course_id: null,
  batch: '',
  batch_id: null,
  // Kept for UI eligibility check only when DB course sets min_ministry_years > 0
  ministry_experience_years: '',
  // Maps to public.student_addresses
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
  // Maps to public.student_family_members
  father_name: '',
  mother_name: '',
  marital_status: '',
  spouse_name: '',
  spouse_occupation: '',
  children_count: '0',
  occupation: '',
  // Maps to public.student_qualifications
  qualifications: [
    { degree: '', institution: '', year: '' },
    { degree: '', institution: '', year: '' },
    { degree: '', institution: '', year: '' },
    { degree: '', institution: '', year: '' },
  ],
  how_did_you_know_cbc: '',
  // Maps to public.student_office_reviews
  office_application_received: '',
  office_application_fee_received: '',
  office_photograph_received: '',
  office_reviewed_by: '',
  office_decision: 'Pending',
  office_decision_date: '',
  office_remarks: '',
  // Maps to public.students.admission_status_id / status_remarks
  admission_status_id: null,
  admission_status_code: '',
  admission_status_en: '',
  admission_status_te: '',
  status_remarks: '',
  can_take_exam: false,
  is_read_only: false,
  // Maps to public.student_interests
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
  graduated_at: null,
  evaluations: [],
};