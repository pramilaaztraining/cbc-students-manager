/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentFormConstants.js
 * @description Shared constants, runtime DB-backed catalog registries,
 *              admission lifecycle helpers, course eligibility evaluators, DOB &
 *              age helpers, media URL resolvers, roll-number formatters, and
 *              initial reset state used across StudentFormScreen,
 *              EligibilityGate, and StudentDirectoryTable. Zero inline CSS.
 *
 *              Catalog Policy:
 *              - Courses, course display names, batch eligibility, closed
 *                batches, eligibility rules, and `public.admission_statuses`
 *                are hydrated at runtime from PostgreSQL via setters rather
 *                than hardcoded static tables.
 *              - `ALL_BATCH_ITEMS` and `DEFAULT_ADMISSION_STATUSES` are kept
 *                only as backward-compatible shims so existing imports compile
 *                while migrating callers to runtime/context catalogs.
 * ============================================================================
 */

import { Country } from 'country-state-city';
import { API_BASE_URL } from '../../utils/api';

/* --------------------------------------------------------------------------
 * Runtime DB-backed catalog registries
 * -------------------------------------------------------------------------- */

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

/** Registers live course rows from `public.courses` / `CurriculumContext`. */
export const setRuntimeCourseCatalog = (courses = []) => {
  runtimeCourses = Array.isArray(courses)
    ? courses
        .map((c, idx) => {
          const courseName = String(
            c?.course_name || c?.code || c?.course_code || c?.track_key || ''
          ).trim();
          if (!courseName) return null;
          return {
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

/** Registers DB/API-driven eligibility rules keyed by course name or track_key. */
export const setRuntimeEligibilityRules = (rules = {}) => {
  runtimeCourseEligibilityRules =
    rules && typeof rules === 'object' ? { ...rules } : {};
};

/** Registers batches from `public.batches` / `BatchesContext` and tracks closed keys. */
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
        value: label,
        label,
        isBlocked: isClosed,
      });
    }
  });

  runtimeClosedBatchKeys = closed;
  runtimeBatchItems = items;
  ALL_BATCH_ITEMS.splice(0, ALL_BATCH_ITEMS.length, ...items);
};

/** Registers live rows from PostgreSQL `public.admission_statuses`. */
export const setRuntimeAdmissionStatuses = (statuses = []) => {
  runtimeAdmissionStatuses = Array.isArray(statuses)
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
        }))
        .sort((a, b) => a.step_order - b.step_order)
    : [];

  DEFAULT_ADMISSION_STATUSES.splice(
    0,
    DEFAULT_ADMISSION_STATUSES.length,
    ...runtimeAdmissionStatuses
  );
};

/** Returns the currently registered DB `admission_statuses` rows. */
export const getAdmissionStatuses = () => runtimeAdmissionStatuses;

/** Returns the currently registered DB batch items. */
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

/* --------------------------------------------------------------------------
 * Select option catalogs & eligibility bounds
 * -------------------------------------------------------------------------- */

/** Honorific titles shown in the registration form. */
export const TITLE_OPTIONS = ['Bro.', 'Sis.'];

/** Returns runtime DB course names; prefer `useCurriculum().courseOptions` in UI. */
export const getCourseOptions = () =>
  runtimeCourses.map((c) => c.course_name);

/** Empty default array kept for backward imports; hydrated via `setRuntimeCourseCatalog`. */
export const COURSE_OPTIONS = [];

/** Formats a course code or name to its DB `course_name` only (no `title` suffix). */
export const formatCourseNameOnly = (courseCode = '') => {
  const raw = String(courseCode || '').trim();
  if (!raw) return '—';
  const matched = findRuntimeCourse(raw);
  return matched?.course_name || raw;
};

/** Gender options for extended course profiles. */
export const GENDER_OPTIONS = ['Male', 'Female'];

/** Marital status options used to toggle spouse fields. */
export const MARITAL_STATUS_OPTIONS = ['Single', 'Engaged', 'Married', 'Widowed'];

/** Ministry/service interest checkboxes shown in the Ministry tab. */
export const INTEREST_OPTIONS = ['Singing', 'Preaching', 'Testimony Sharing'];

// Age & DOB bounds (18–100 years)
export const MIN_ELIGIBLE_AGE = 18;
export const MAX_ELIGIBLE_AGE = 100;
export const MIN_VALID_DOB_YEAR = new Date().getFullYear() - MAX_ELIGIBLE_AGE;

// Upper exclusive bound for ministry experience years (0–89)
export const MAX_MINISTRY_YEARS_EXCLUSIVE = 90;

/** Returns an ISO date (YYYY-MM-DD) offset by `yearsAgo` and `dayOffset`. */
function formatIsoDateOffsetYears(yearsAgo, dayOffset = 0) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - yearsAgo);
  d.setDate(d.getDate() + dayOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Maximum (most recent) eligible DOB for age 18+ (optionally strict > 18). */
export const getMaxEligibleDob = ({ strictOver18 = false } = {}) =>
  formatIsoDateOffsetYears(MIN_ELIGIBLE_AGE, strictOver18 ? -1 : 0);

/** Minimum (oldest) eligible DOB for age 100. */
export const getMinEligibleDob = () =>
  formatIsoDateOffsetYears(MAX_ELIGIBLE_AGE, 0);

/** Runtime eligibility rules reference (hydrated via `setRuntimeEligibilityRules`). */
export const COURSE_ELIGIBILITY_RULES = runtimeCourseEligibilityRules;

/* --------------------------------------------------------------------------
 * Admission lifecycle statuses & batch sentinels
 * -------------------------------------------------------------------------- */

/**
 * Backward-compatible shim for `DEFAULT_ADMISSION_STATUSES`; mutated in place
 * by `setRuntimeAdmissionStatuses()` once DB rows load. Prefer `getAdmissionStatuses()`.
 */
export const DEFAULT_ADMISSION_STATUSES = [];

/** Sentinel value & label for unassigned BTC batches. */
export const PENDING_BATCH_VALUE = 'To Be Assigned';
export const PENDING_BATCH_LABEL = 'To Be Assigned by Office (New Applicant)';

/**
 * Backward-compatible shim for `ALL_BATCH_ITEMS`; mutated in place by
 * `setRuntimeBatchCatalog()` once DB batches load. Prefer `getBatchItems()`.
 */
export const ALL_BATCH_ITEMS = [];

/** Country dropdown options with India pinned first. */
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

/* --------------------------------------------------------------------------
 * Course, batch & status predicates
 * -------------------------------------------------------------------------- */

/** True when the course is batch-enabled per DB `has_batches` (or `btc` fallback). */
export const isBtcCourse = (courseValue) => {
  const matched = findRuntimeCourse(courseValue);
  if (matched && typeof matched.has_batches === 'boolean') {
    return matched.has_batches;
  }
  return normalizeKey(courseValue) === 'btc';
};

/** True when a batch is marked closed/inactive in the registered DB batch catalog. */
export const isBatchBlocked = (batchValue) => {
  const key = String(batchValue || '').trim().toLowerCase();
  if (!key) return false;
  return runtimeClosedBatchKeys.has(key);
};

/** True when a batch is blank, TBA, or pending office assignment. */
export const isPendingBatchAssignment = (batchValue) => {
  const normalized = String(batchValue || '').trim().toLowerCase();
  return (
    !normalized ||
    normalized === PENDING_BATCH_VALUE.toLowerCase() ||
    normalized === 'tba'
  );
};

/** True for non-batch theological courses that collect extended identity/family fields. */
export const isExtendedCourse = (courseValue) => {
  const normalized = normalizeKey(courseValue);
  return Boolean(normalized && !isBtcCourse(courseValue));
};

/** Resolves the runtime eligibility rule object for a course name. */
export const getCourseEligibilityRule = (course = '') => {
  const target = normalizeKey(course);
  if (!target) return null;
  const entry = Object.entries(runtimeCourseEligibilityRules).find(
    ([key]) => normalizeKey(key) === target
  );
  return entry ? entry[1] : null;
};

/** True when a student is admitted per DB `admission_statuses` flags/order or record flags. */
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

/** Resolves the effective `public.admission_statuses` entry for a student record. */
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

/** Normalizes office decision to 'Approved', 'Rejected', or 'Pending'. */
export const resolveEffectiveOfficeDecision = (record = {}) => {
  const raw = String(record?.office_decision || '').trim();
  const code = String(record?.admission_status_code || '').trim().toUpperCase();
  if (raw.toLowerCase() === 'rejected' || code === 'ON_HOLD') return 'Rejected';
  if (isStudentAdmitted(record) || raw.toLowerCase() === 'approved') return 'Approved';
  return 'Pending';
};

/* --------------------------------------------------------------------------
 * Status filter options & matching
 * -------------------------------------------------------------------------- */

/** Meta summary/review filter options paired with DB-backed lifecycle stages. */
export const META_STATUS_FILTER_OPTIONS = [
  { value: 'ADMITTED', label: 'All Admitted', group: 'Quick Summary', adminOnly: false },
  { value: 'NOT_ADMITTED', label: 'All Pre-Admission', group: 'Quick Summary', adminOnly: false },
  { value: 'APPROVED', label: 'Approved', group: 'Office Review', adminOnly: false },
  { value: 'PENDING_REVIEW', label: 'Pending Review', group: 'Office Review', adminOnly: false },
  { value: 'REJECTED', label: 'Rejected', group: 'Office Review', adminOnly: false },
];

/** Builds status filter options dynamically from DB `admission_statuses` rows. */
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

/** Backward-compatible snapshot; prefer `getStudentStatusFilterOptions(rows)` in memos. */
export const STUDENT_STATUS_FILTER_OPTIONS = getStudentStatusFilterOptions();

/** Evaluates whether a student row satisfies the selected status filter. */
export const matchesStudentStatusFilter = (
  row,
  statusFilter,
  statusCatalog = runtimeAdmissionStatuses
) => {
  if (!statusFilter || statusFilter === 'ALL') return true;
  const resolvedMeta = resolveAdmissionStatusMeta(row, statusCatalog);
  const rowStatusCode = String(resolvedMeta?.code || '').trim().toUpperCase();
  const admitted = isStudentAdmitted(row, statusCatalog);
  const decision = resolveEffectiveOfficeDecision(row).toLowerCase();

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

/* --------------------------------------------------------------------------
 * Age, DOB & eligibility evaluation helpers
 * -------------------------------------------------------------------------- */

/** Calculates completed years of age from an ISO YYYY-MM-DD date string. */
export const calculateAgeFromDob = (dobString) => {
  if (!dobString) return '';
  const match = String(dobString)
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dob = new Date(year, month, day);

  if (
    Number.isNaN(dob.getTime()) ||
    dob.getFullYear() !== year ||
    dob.getMonth() !== month ||
    dob.getDate() !== day
  ) {
    return '';
  }

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
};

/** Validates calendar DOB format, year bounds, and 18–100 age eligibility. */
export const getDobValidationError = (
  dobString,
  { requireAgeRange = true, strictOver18 = false } = {}
) => {
  const raw = String(dobString || '').trim();
  if (!raw) return 'Date of Birth is required.';

  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return 'Enter a valid Date of Birth (YYYY-MM-DD).';

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const minYear = new Date().getFullYear() - MAX_ELIGIBLE_AGE;
  const maxYear = new Date().getFullYear() - MIN_ELIGIBLE_AGE;

  if (year < minYear || year > maxYear) {
    return `Birth year must be between ${minYear} and ${maxYear} (ages ${MIN_ELIGIBLE_AGE}–${MAX_ELIGIBLE_AGE}).`;
  }

  const dob = new Date(year, month - 1, day);
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getFullYear() !== year ||
    dob.getMonth() !== month - 1 ||
    dob.getDate() !== day
  ) {
    return 'Enter a valid calendar Date of Birth.';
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

/** Evaluates course eligibility blockers and warnings for EligibilityGate. */
export function evaluateCourseEligibility({
  course = '',
  dateOfBirth = '',
  batch = '',
  ministryYears = '',
  eligibilityConfirmed = false,
  hasCertificate = false,
  isExistingRecord = false,
  qualifications = [],
} = {}) {
  const normalizedCourse = String(course || '').trim();
  const rule = getCourseEligibilityRule(normalizedCourse);
  const reasons = [];
  const warnings = [];

  if (!normalizedCourse) {
    return {
      status: 'idle',
      eligible: false,
      rule: null,
      reasons: ['Select a programme to verify admission requirements.'],
      warnings: [],
    };
  }

  if (isBtcCourse(normalizedCourse)) {
    if (batch && isBatchBlocked(batch) && !isExistingRecord) {
      reasons.push(
        `${batch} is closed for new admissions. Choose an active batch or allow office assignment.`
      );
    } else if (isPendingBatchAssignment(batch)) {
      warnings.push('Batch will be assigned by the Admissions Office after review.');
    }

    const minYears = Number(rule?.minMinistryYears ?? 0);
    if (rule?.requiresMinistryExperience || minYears > 0) {
      const rawYears = String(ministryYears ?? '').trim();
      const years = Number(rawYears);
      if (rawYears === '' || !/^\d+$/.test(rawYears) || !Number.isFinite(years)) {
        reasons.push(
          `Enter your years of ministry experience (minimum ${minYears} years required).`
        );
      } else if (years < minYears) {
        reasons.push(
          `Not eligible to proceed: You entered ${years} year(s) of ministry experience. At least ${minYears} years required.`
        );
      } else if (years >= MAX_MINISTRY_YEARS_EXCLUSIVE) {
        reasons.push(
          `Years of ministry experience must be less than ${MAX_MINISTRY_YEARS_EXCLUSIVE} years.`
        );
      }
    }
  }

  if (rule?.requiresDobCheck) {
    const dobError = getDobValidationError(dateOfBirth, {
      requireAgeRange: true,
      strictOver18: false,
    });
    if (dobError) {
      reasons.push(dobError);
    }

    const qualList = Array.isArray(qualifications) ? qualifications : [];
    const hasCompletedQualification = qualList.some(
      (item) =>
        String(item?.degree || '').trim().length > 0 &&
        /^(19|20)\d{2}$/.test(String(item?.year || '').trim())
    );
    if (!hasCompletedQualification) {
      warnings.push(
        'You will also enter your qualification details (Degree and Year) in the Education tab.'
      );
    }
  }

  if (!hasCertificate && rule?.certificateLabel) {
    reasons.push(`Upload your ${rule.certificateLabel} to proceed.`);
  }

  if (!eligibilityConfirmed && rule?.requirement) {
    reasons.push(
      `Confirm that you meet the "${rule.requirement}" requirement before proceeding.`
    );
  }

  return {
    status: reasons.length === 0 ? 'eligible' : 'ineligible',
    eligible: reasons.length === 0,
    rule,
    reasons,
    warnings,
  };
}

/* --------------------------------------------------------------------------
 * Media, spouse labels, formatting & initial form state
 * -------------------------------------------------------------------------- */

/** Resolves relative/API media URLs against `API_BASE_URL` and appends optional cache-busting. */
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

/** Returns gender-appropriate labels and placeholders for spouse fields. */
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

/** Joins title, first name, and last name into a display string. */
export const formatStudentFullName = (student = {}) =>
  [student.title_prefix, student.first_name, student.last_name]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ');

/** Formats or returns the canonical roll number for a student record. */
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

/** Comparator sorting students by runtime course order, roll number, and full name. */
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

/** Default empty state used when resetting or canceling student edits. */
export const EMPTY_RESET_STATE = {
  id: null,
  roll_no: '',
  title_prefix: '',
  first_name: '',
  last_name: '',
  email: '',
  course: '',
  batch: '',
  ministry_experience_years: '',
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
  admission_status_id: null,
  admission_status_code: '',
  admission_status_en: '',
  admission_status_te: '',
  status_remarks: '',
  can_take_exam: false,
  is_read_only: false,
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