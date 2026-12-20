/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentFormConstants.js
 * @description Shared constants, course display-name helpers, admission
 *              lifecycle catalogs, course eligibility rules/evaluators, DOB &
 *              age helpers, media URL resolvers, roll-number formatters, and
 *              initial reset state used across StudentFormScreen,
 *              EligibilityGate, and StudentDirectoryTable. Zero inline CSS.
 * ============================================================================
 */

import { Country } from 'country-state-city';

/* --------------------------------------------------------------------------
 * Select option catalogs & eligibility bounds
 * -------------------------------------------------------------------------- */

/** Honorific titles shown in the registration form. */
export const TITLE_OPTIONS = ['Bro.', 'Sis.'];

/** Supported theological courses offered by the institution. */
export const COURSE_OPTIONS = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];

/** Clean course-name labels (without subject-list suffixes). */
export const COURSE_DISPLAY_NAMES = {
  BTC: 'BTC (Bible Training Course)',
  'D.Th': 'Diploma in Theology (D.Th)',
  'B.Th': 'Bachelor of Theology (B.Th)',
  'M.Min / M.Div': 'Master of Divinity (M.Min / M.Div)',
  'M.Th': 'Master of Theology (M.Th)',
};

/** Formats a course code to its display name only. */
export const formatCourseNameOnly = (courseCode = '') => {
  const key = String(courseCode || '').trim();
  return COURSE_DISPLAY_NAMES[key] || key || '—';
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

/** Per-course admission rules, required certificates, and age/ministry checks. */
export const COURSE_ELIGIBILITY_RULES = {
  BTC: {
    label: 'BTC / Certificate in Theology (C.Th)',
    requirement: '2 Years of Ministry Experience',
    certificateLabel: 'Ministry Experience Certificate / Pastor Recommendation Letter',
    requiresMinistryExperience: true,
    minMinistryYears: 2,
    requiresDobCheck: false,
  },
  'D.Th': {
    label: 'Diploma in Theology (D.Th)',
    requirement: '10th Class',
    certificateLabel: '10th Class / SSC Pass Certificate',
    requiresMinistryExperience: false,
    minMinistryYears: 0,
    requiresDobCheck: true,
  },
  'B.Th': {
    label: 'Bachelor of Theology (B.Th)',
    requirement: '12th Class / Diploma',
    certificateLabel: '12th Class / Intermediate / Diploma Certificate',
    requiresMinistryExperience: false,
    minMinistryYears: 0,
    requiresDobCheck: true,
  },
  'M.Min / M.Div': {
    label: 'Master of Divinity (M.Min / M.Div)',
    requirement: 'Degree / B.Th',
    certificateLabel: 'Graduation Degree or B.Th Certificate',
    requiresMinistryExperience: false,
    minMinistryYears: 0,
    requiresDobCheck: true,
  },
  'M.Th': {
    label: 'Master of Theology (M.Th)',
    requirement: 'M.A. / M.Sc. / M.Com. / M.Div',
    certificateLabel: 'M.A. / M.Sc. / M.Com. / M.Div Certificate',
    requiresMinistryExperience: false,
    minMinistryYears: 0,
    requiresDobCheck: true,
  },
};

/* --------------------------------------------------------------------------
 * Admission lifecycle statuses & batch catalogs
 * -------------------------------------------------------------------------- */

/** Fallback catalog for normalized `admission_statuses` (English + Telugu). */
export const DEFAULT_ADMISSION_STATUSES = [
  {
    id: 1,
    code: 'DRAFT',
    label_en: 'Saved Draft',
    label_te: 'డ్రాఫ్ట్',
    description: 'Application saved partially by applicant',
    badge_variant: 'neutral',
    step_order: 1,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 2,
    code: 'PENDING_ADMISSION',
    label_en: 'Pending Admission',
    label_te: 'అడ్మిషన్ పెండింగ్',
    description: 'Submitted and awaiting admin document verification',
    badge_variant: 'warning',
    step_order: 2,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 3,
    code: 'DOCS_REQUIRED',
    label_en: 'Corrections Needed',
    label_te: 'సవరణ అవసరం',
    description: 'Admin requested re-upload or correction of documents',
    badge_variant: 'danger',
    step_order: 3,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 4,
    code: 'ADMITTED_FEE_PENDING',
    label_en: 'Admitted (Fee Pending)',
    label_te: 'ఫీజు పెండింగ్',
    description: 'Approved for paid course; awaiting 1st fee installment or waiver',
    badge_variant: 'info',
    step_order: 4,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 5,
    code: 'ACTIVE_ENROLLED',
    label_en: 'Active / Enrolled',
    label_te: 'చురుకైన విద్యార్థి',
    description: 'Roll number active; attending classes, devotions, and evaluations',
    badge_variant: 'primary',
    step_order: 5,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 6,
    code: 'EXAM_ELIGIBLE',
    label_en: 'Exam Eligible',
    label_te: 'పరీక్షకు అర్హులు',
    description: 'Attendance, notes, and fee dues cleared for semester exams',
    badge_variant: 'success',
    step_order: 6,
    can_take_exam: true,
    is_read_only: false,
  },
  {
    id: 7,
    code: 'EXAM_COMPLETED',
    label_en: 'Exams Completed',
    label_te: 'పరీక్షలు పూర్తయ్యాయి',
    description: 'Semester exams submitted and scores locked',
    badge_variant: 'info',
    step_order: 7,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 8,
    code: 'GRADUATION_CLEARED',
    label_en: 'Ready for Graduation',
    label_te: 'పట్టాకు సిద్ధం',
    description: 'All semesters passed and cleared for convocation',
    badge_variant: 'purple',
    step_order: 8,
    can_take_exam: false,
    is_read_only: false,
  },
  {
    id: 9,
    code: 'PASSED_OUT',
    label_en: 'Passed Out / Alumni',
    label_te: 'ఉత్తీర్ణులయ్యారు',
    description: 'Graduated from college; portal switched to read-only alumni mode',
    badge_variant: 'teal',
    step_order: 9,
    can_take_exam: false,
    is_read_only: true,
  },
  {
    id: 10,
    code: 'ON_HOLD',
    label_en: 'On Hold / Discontinued',
    label_te: 'నిలిపివేయబడింది',
    description: 'Enrollment paused or discontinued by administration',
    badge_variant: 'muted',
    step_order: 10,
    can_take_exam: false,
    is_read_only: true,
  },
];

/** Sentinel value & label for unassigned BTC batches. */
export const PENDING_BATCH_VALUE = 'To Be Assigned';
export const PENDING_BATCH_LABEL = 'To Be Assigned by Office (New Applicant)';

/** Historical BTC batches closed for new registrations. */
export const BLOCKED_BATCH_NUMBERS = new Set([1, 2, 3, 4, 5, 6, 7]);

/** Batch 1–20 dropdown metadata with closed-batch flags. */
export const ALL_BATCH_ITEMS = Array.from({ length: 20 }, (_, i) => {
  const num = i + 1;
  const label = `Batch ${num}`;
  return {
    value: label,
    label,
    isBlocked: BLOCKED_BATCH_NUMBERS.has(num),
  };
});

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

/** True when the selected course is BTC. */
export const isBtcCourse = (courseValue) =>
  String(courseValue || '').trim().toUpperCase() === 'BTC';

/** True when a batch string matches a closed/blocked batch number. */
export const isBatchBlocked = (batchValue) => {
  const normalized = String(batchValue || '').trim();
  const match = normalized.match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  return BLOCKED_BATCH_NUMBERS.has(Number(match[1]));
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

/** True for non-BTC theological courses that collect extended identity/family fields. */
export const isExtendedCourse = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

/** Resolves the eligibility rule object for a course name. */
export const getCourseEligibilityRule = (course = '') => {
  const key = String(course || '').trim();
  if (!key) return null;
  if (isBtcCourse(key)) return COURSE_ELIGIBILITY_RULES.BTC;
  return COURSE_ELIGIBILITY_RULES[key] || null;
};

/** True when a student record is admitted or in an admitted lifecycle stage (4–9). */
export const isStudentAdmitted = (record = {}) => {
  if (!record || typeof record !== 'object') return false;
  if (record.is_batch_admitted) return true;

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

/** Resolves the effective `admission_statuses` entry for a student record. */
export const resolveAdmissionStatusMeta = (
  record = {},
  statusCatalog = DEFAULT_ADMISSION_STATUSES
) => {
  const catalog =
    Array.isArray(statusCatalog) && statusCatalog.length > 0
      ? statusCatalog
      : DEFAULT_ADMISSION_STATUSES;

  const decision = String(record?.office_decision || '').trim().toLowerCase();
  const rawCode = String(record?.admission_status_code || '').trim().toUpperCase();
  const statusId = Number(record?.admission_status_id);

  if (decision === 'rejected') {
    return catalog.find((s) => s.code === 'ON_HOLD') || catalog[9];
  }

  const isPreAdmissionStage =
    (!rawCode && (!statusId || statusId <= 2)) ||
    rawCode === 'DRAFT' ||
    rawCode === 'PENDING_ADMISSION';

  if ((decision === 'approved' || record?.is_batch_admitted) && isPreAdmissionStage) {
    const admittedCode = isExtendedCourse(record?.course)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    return catalog.find((s) => s.code === admittedCode) || catalog[4];
  }

  if (Number.isInteger(statusId) && statusId > 0) {
    const byId = catalog.find((s) => Number(s.id) === statusId);
    if (byId) return byId;
  }

  if (rawCode) {
    const byCode = catalog.find((s) => String(s.code).toUpperCase() === rawCode);
    if (byCode) return byCode;
  }

  if (isStudentAdmitted(record)) {
    const fallbackCode = isExtendedCourse(record?.course)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    return catalog.find((s) => s.code === fallbackCode) || catalog[4];
  }

  return catalog.find((s) => s.code === 'PENDING_ADMISSION') || catalog[1];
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

/** Filter dropdown options for lifecycle stages, summaries, and office review. */
export const STUDENT_STATUS_FILTER_OPTIONS = [
  { value: 'ADMITTED', label: 'All Admitted (Stages 4–9)', group: 'Quick Summary', adminOnly: false },
  { value: 'NOT_ADMITTED', label: 'All Pre-Admission (Stages 1–3)', group: 'Quick Summary', adminOnly: false },
  { value: 'DRAFT', label: '1. Saved Draft', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'PENDING_ADMISSION', label: '2. Pending Admission', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'DOCS_REQUIRED', label: '3. Corrections Needed', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'ADMITTED_FEE_PENDING', label: '4. Admitted (Fee Pending)', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'ACTIVE_ENROLLED', label: '5. Active / Enrolled', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'EXAM_ELIGIBLE', label: '6. Exam Eligible', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'EXAM_COMPLETED', label: '7. Exams Completed', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'GRADUATION_CLEARED', label: '8. Ready for Graduation', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'PASSED_OUT', label: '9. Passed Out / Alumni', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'ON_HOLD', label: '10. On Hold / Discontinued', group: 'Lifecycle Stage', adminOnly: false },
  { value: 'APPROVED', label: 'Approved', group: 'Office Review', adminOnly: false },
  { value: 'PENDING_REVIEW', label: 'Pending Review', group: 'Office Review', adminOnly: false },
  { value: 'REJECTED', label: 'Rejected', group: 'Office Review', adminOnly: false },
];

/** Evaluates whether a student row satisfies the selected status filter. */
export const matchesStudentStatusFilter = (
  row,
  statusFilter,
  statusCatalog = DEFAULT_ADMISSION_STATUSES
) => {
  if (!statusFilter || statusFilter === 'ALL') return true;
  const resolvedMeta = resolveAdmissionStatusMeta(row, statusCatalog);
  const rowStatusCode = String(resolvedMeta?.code || '').trim().toUpperCase();
  const admitted = isStudentAdmitted(row);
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

  if (!normalizedCourse || !rule) {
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
        `${batch} is closed for new admissions. Choose an active batch (Batch 8–20) or allow office assignment.`
      );
    } else if (isPendingBatchAssignment(batch)) {
      warnings.push('Batch will be assigned by the Admissions Office after review.');
    }

    const rawYears = String(ministryYears ?? '').trim();
    const years = Number(rawYears);
    if (rawYears === '' || !/^\d+$/.test(rawYears) || !Number.isFinite(years)) {
      reasons.push(
        `Enter your years of ministry experience (minimum ${rule.minMinistryYears} years required for BTC / C.Th).`
      );
    } else if (years < rule.minMinistryYears) {
      reasons.push(
        `Not eligible to proceed: You entered ${years} year(s) of ministry experience. BTC / C.Th requires at least ${rule.minMinistryYears} years.`
      );
    } else if (years >= MAX_MINISTRY_YEARS_EXCLUSIVE) {
      reasons.push(
        `Years of ministry experience must be less than ${MAX_MINISTRY_YEARS_EXCLUSIVE} years.`
      );
    }
  }

  if (rule.requiresDobCheck) {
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

  if (!hasCertificate) {
    reasons.push(`Upload your ${rule.certificateLabel} to proceed.`);
  }

  if (!eligibilityConfirmed) {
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

/** Resolves relative/API media URLs safely and appends optional cache-busting. */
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
    const cleanBase =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin.replace(/\/+$/, '')
        : '';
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
  const isBtc = rawCourse === 'BTC';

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

/** Comparator sorting students by course rank, roll number, and full name. */
export const compareStudentsByCourseRollName = (a = {}, b = {}) => {
  const courseA = String(a.course || '').trim();
  const courseB = String(b.course || '').trim();

  const rankA = COURSE_OPTIONS.findIndex(
    (c) => c.toLowerCase() === courseA.toLowerCase()
  );
  const rankB = COURSE_OPTIONS.findIndex(
    (c) => c.toLowerCase() === courseB.toLowerCase()
  );

  const normalizedRankA = rankA === -1 ? COURSE_OPTIONS.length : rankA;
  const normalizedRankB = rankB === -1 ? COURSE_OPTIONS.length : rankB;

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
  admission_status_id: 2,
  admission_status_code: 'PENDING_ADMISSION',
  admission_status_en: 'Pending Admission',
  admission_status_te: 'అడ్మిషన్ పెండింగ్',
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