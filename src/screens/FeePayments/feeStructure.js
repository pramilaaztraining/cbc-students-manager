/**
 * ============================================================================
 * @file feeStructure.js
 * @description Official CBC Course Fee Structure, Semester Metadata & 4-Semester
 *              Split Helpers (with full backward-compatible constant & helper exports):
 *   1. Application & Admission fee: Rs. 1,000/-
 *   2. Tuition fee (Monthly): Rs. 500/- (24 months = Rs. 12,000/-)
 *   3. Graduation fee, Certificate fee & Marks Memo etc.:
 *      - C.Th & D.Th: Rs. 5,000/-  (Total: Rs. 18,000/- | Rs. 4,500/sem)
 *      - B.Th:        Rs. 8,000/-  (Total: Rs. 21,000/- | Rs. 5,250/sem)
 *      - M.Div/M.Min: Rs. 10,000/- (Total: Rs. 23,000/- | Rs. 5,750/sem)
 *      - M.Th:        Rs. 12,000/- (Total: Rs. 25,000/- | Rs. 6,250/sem)
 *   - BTC: Free (Rs. 0/-)
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// Core Fee Constants & Backward-Compatible Aliases
// ----------------------------------------------------------------------------
export const CBC_APPLICATION_ADMISSION_FEE = 1000;
export const APPLICATION_ADMISSION_FEE = 1000;
export const APPLICATION_FEE = 1000;
export const ADMISSION_FEE = 1000;

export const CBC_MONTHLY_TUITION_FEE = 500;
export const MONTHLY_TUITION_FEE = 500;
export const MONTHLY_FEE = 500;

export const CBC_COURSE_DURATION_MONTHS = 20;
export const COURSE_DURATION_MONTHS = 20;
export const COURSE_MONTHS = 20;
export const TOTAL_COURSE_MONTHS = 20;
export const TUITION_MONTHS = 20;
export const FEE_MONTHS = 20;
export const SEMESTER_MONTHS = 6;

export const CBC_TOTAL_TUITION_FEE =
  CBC_MONTHLY_TUITION_FEE * CBC_COURSE_DURATION_MONTHS; // Rs. 12,000/-
export const TOTAL_TUITION_FEE = CBC_TOTAL_TUITION_FEE;

export const CBC_SEMESTER_COUNT = 4;
export const SEMESTER_COUNT = 4;
export const DEFAULT_INSTALLMENTS_PER_SEMESTER = 6;
export const DEFAULT_TOTAL_FEE = 21000; // Default B.Th total (1,000 + 12,000 + 8,000)

export const GRADUATION_FEE_CTH_DTH = 5000;
export const GRADUATION_FEE_BTH = 8000;
export const GRADUATION_FEE_MDIV = 10000;
export const GRADUATION_FEE_MTH = 12000;

// ----------------------------------------------------------------------------
// Course & Semester Lists
// ----------------------------------------------------------------------------
export const COURSES = [
  'BTC',
  'C.Th',
  'D.Th',
  'B.Th',
  'M.Div / M.Min',
  'M.Th',
];

export const COURSE_LIST = COURSES;
export const ALL_COURSES = COURSES;

export const FEE_APPLICABLE_COURSES = [
  'C.Th',
  'D.Th',
  'B.Th',
  'M.Div / M.Min',
  'M.Th',
];

// Numeric array so tabs rendering `Semester ${sem}` display "Semester 1".."Semester 4"
export const SEMESTERS = [1, 2, 3, 4];

export const SEMESTER_ITEMS = [
  { key: '1', number: 1, label: 'Semester 1', shortLabel: 'Sem 1' },
  { key: '2', number: 2, label: 'Semester 2', shortLabel: 'Sem 2' },
  { key: '3', number: 3, label: 'Semester 3', shortLabel: 'Sem 3' },
  { key: '4', number: 4, label: 'Semester 4', shortLabel: 'Sem 4' },
];

export const FEE_CATEGORIES = [
  'Course Fee',
  'Application & Admission Fee',
  'Tuition Fee (Monthly)',
  'Graduation & Certificate Fee',
  'Other',
];

export const PAYMENT_MODES = [
  'PhonePe / UPI',
  'Bank Transfer (NEFT / IMPS)',
  'Cash',
  'Cheque / DD',
  'Other',
];

export const GRADUATION_FEES_BY_COURSE = [
  { key: 'cth_dth', coursesLabel: 'C.Th & D.Th', amount: 5000 },
  { key: 'bth', coursesLabel: 'B.Th', amount: 8000 },
  { key: 'mdiv', coursesLabel: 'M.Div / M.Min', amount: 10000 },
  { key: 'mth', coursesLabel: 'M.Th', amount: 12000 },
];

export const COURSE_FEE_RULES = {
  BTC: {
    isFree: true,
    applicationFee: 0,
    monthlyTuitionFee: 0,
    monthsCount: 0,
    totalTuitionFee: 0,
    graduationFee: 0,
    totalCourseFee: 0,
    perSemesterFee: 0,
  },
  'C.Th': {
    isFree: false,
    applicationFee: 1000,
    monthlyTuitionFee: 500,
    monthsCount: 24,
    totalTuitionFee: 12000,
    graduationFee: 5000,
    totalCourseFee: 18000,
    perSemesterFee: 4500,
  },
  'D.Th': {
    isFree: false,
    applicationFee: 1000,
    monthlyTuitionFee: 500,
    monthsCount: 24,
    totalTuitionFee: 12000,
    graduationFee: 5000,
    totalCourseFee: 18000,
    perSemesterFee: 4500,
  },
  'B.Th': {
    isFree: false,
    applicationFee: 1000,
    monthlyTuitionFee: 500,
    monthsCount: 24,
    totalTuitionFee: 12000,
    graduationFee: 8000,
    totalCourseFee: 21000,
    perSemesterFee: 5250,
  },
  'M.Div / M.Min': {
    isFree: false,
    applicationFee: 1000,
    monthlyTuitionFee: 500,
    monthsCount: 24,
    totalTuitionFee: 12000,
    graduationFee: 10000,
    totalCourseFee: 23000,
    perSemesterFee: 5750,
  },
  'M.Th': {
    isFree: false,
    applicationFee: 1000,
    monthlyTuitionFee: 500,
    monthsCount: 24,
    totalTuitionFee: 12000,
    graduationFee: 12000,
    totalCourseFee: 25000,
    perSemesterFee: 6250,
  },
};

// ----------------------------------------------------------------------------
// Course Classification & Fee Calculation Helpers
// ----------------------------------------------------------------------------
export function normalizeCourseKey(courseName) {
  return String(courseName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isFreeBtcCourse(courseName) {
  const key = normalizeCourseKey(courseName);
  return key === 'btc' || key.includes('bibletraining');
}

export function isTuitionFreeCourse(courseName) {
  return isFreeBtcCourse(courseName);
}

export function isFeeExemptCourse(courseName) {
  return isFreeBtcCourse(courseName);
}

export function getGraduationFeeForCourse(courseName) {
  const key = normalizeCourseKey(courseName);
  if (!key || isFreeBtcCourse(courseName)) return 0;

  if (
    key.includes('cth') ||
    key.includes('dth') ||
    key.includes('diploma') ||
    key.includes('certificate')
  ) {
    return 5000;
  }
  if (key.includes('bth') || key.includes('bachelor')) {
    return 8000;
  }
  if (
    key.includes('mdiv') ||
    key.includes('mmin') ||
    key.includes('divinity') ||
    key.includes('ministry')
  ) {
    return 10000;
  }
  if (key.includes('mth') || key.includes('masteroftheology')) {
    return 12000;
  }
  return 8000;
}

export function getGraduationCertFeeByCourse(courseName) {
  return getGraduationFeeForCourse(courseName);
}

export function getGraduationCertificateFeeByCourse(courseName) {
  return getGraduationFeeForCourse(courseName);
}

export function getGraduationCertFee(courseName) {
  return getGraduationFeeForCourse(courseName);
}

export function getCourseFeeBreakdown(courseName) {
  if (isFreeBtcCourse(courseName)) {
    return {
      isFree: true,
      courseLabel: courseName || 'BTC',
      applicationFee: 0,
      monthlyTuitionFee: 0,
      monthsCount: 0,
      totalTuitionFee: 0,
      graduationFee: 0,
      totalCourseFee: 0,
      perSemesterFee: 0,
    };
  }

  const graduationFee = getGraduationFeeForCourse(courseName);
  const totalCourseFee =
    CBC_APPLICATION_ADMISSION_FEE + CBC_TOTAL_TUITION_FEE + graduationFee;
  const perSemesterFee = Math.round(totalCourseFee / CBC_SEMESTER_COUNT);

  return {
    isFree: false,
    courseLabel: courseName || 'B.Th',
    applicationFee: CBC_APPLICATION_ADMISSION_FEE,
    monthlyTuitionFee: CBC_MONTHLY_TUITION_FEE,
    monthsCount: CBC_COURSE_DURATION_MONTHS,
    totalTuitionFee: CBC_TOTAL_TUITION_FEE,
    graduationFee,
    totalCourseFee,
    perSemesterFee,
  };
}

export function getCourseFeeRule(courseName) {
  return getCourseFeeBreakdown(courseName);
}

export function getCourseFeeSummary(courseName) {
  return getCourseFeeBreakdown(courseName);
}

export function getDefaultCourseTotalFee(courseName) {
  return getCourseFeeBreakdown(courseName).totalCourseFee;
}

export function getDefaultTotalFeeForCourse(courseName) {
  return getCourseFeeBreakdown(courseName).totalCourseFee;
}

export function getDefaultCourseFee(courseName) {
  return getCourseFeeBreakdown(courseName).totalCourseFee;
}

export function computeCourseFee(courseName) {
  return getCourseFeeBreakdown(courseName).totalCourseFee;
}

// ----------------------------------------------------------------------------
// 4-Semester Split & Fee Plan Normalization Helpers
// ----------------------------------------------------------------------------
export function splitTotalAcrossFourSemesters(totalAmount) {
  const total = Math.max(0, Math.round(Number(totalAmount) || 0));
  const base = Math.floor(total / 4);
  const remainder = total - base * 4;
  return [
    base + (remainder >= 1 ? 1 : 0),
    base + (remainder >= 2 ? 1 : 0),
    base + (remainder >= 3 ? 1 : 0),
    base,
  ];
}

export function splitTotalFeeAcrossSemesters(totalAmount) {
  const [sem1, sem2, sem3, sem4] = splitTotalAcrossFourSemesters(totalAmount);
  const result = [sem1, sem2, sem3, sem4];
  result.sem1_fee = sem1;
  result.sem2_fee = sem2;
  result.sem3_fee = sem3;
  result.sem4_fee = sem4;
  result.sem1 = sem1;
  result.sem2 = sem2;
  result.sem3 = sem3;
  result.sem4 = sem4;
  return result;
}

export function splitFeeAcrossSemesters(totalAmount) {
  return splitTotalFeeAcrossSemesters(totalAmount);
}

export function getSemesterFeeSplit(totalAmount) {
  return splitTotalFeeAcrossSemesters(totalAmount);
}

export function calculateSemesterFees(totalAmount) {
  const [sem1, sem2, sem3, sem4] = splitTotalAcrossFourSemesters(totalAmount);
  return {
    sem1_fee: sem1,
    sem2_fee: sem2,
    sem3_fee: sem3,
    sem4_fee: sem4,
    semesters: [sem1, sem2, sem3, sem4],
  };
}

export function normalizeFeePlan(plan, courseName = '') {
  const breakdown = getCourseFeeBreakdown(plan?.course || courseName);
  if (breakdown.isFree) {
    return {
      ...(plan || {}),
      total_fee: 0,
      sem1_fee: 0,
      sem2_fee: 0,
      sem3_fee: 0,
      sem4_fee: 0,
      installments_per_semester: DEFAULT_INSTALLMENTS_PER_SEMESTER,
    };
  }

  const rawTotal = Number(plan?.total_fee);
  // Migrate legacy default totals (4000 or old 12700/15700/17700/19700) to updated CBC structure
  const legacyTotals = new Set([4000, 12700, 15700, 17700, 19700]);
  const effectiveTotal =
    Number.isFinite(rawTotal) && rawTotal > 0 && !legacyTotals.has(rawTotal)
      ? Math.round(rawTotal)
      : breakdown.totalCourseFee;

  const [sem1, sem2, sem3, sem4] =
    splitTotalAcrossFourSemesters(effectiveTotal);

  return {
    ...(plan || {}),
    total_fee: effectiveTotal,
    sem1_fee: sem1,
    sem2_fee: sem2,
    sem3_fee: sem3,
    sem4_fee: sem4,
    installments_per_semester:
      Math.max(1, Number(plan?.installments_per_semester)) ||
      DEFAULT_INSTALLMENTS_PER_SEMESTER,
  };
}

export function buildSemesterSplitRecords(totalAmount, installments = []) {
  const semFees = splitTotalAcrossFourSemesters(totalAmount);
  const list = Array.isArray(installments) ? installments : [];

  return SEMESTER_ITEMS.map((sem, idx) => {
    const semFee = semFees[idx] || 0;
    const semRows = list.filter(
      (item) =>
        Number(item?.semester) === sem.number ||
        String(item?.semester || '').trim().toLowerCase() ===
          sem.label.toLowerCase()
    );
    const paidAmount = semRows.reduce(
      (sum, item) =>
        sum + Math.max(0, Number(item?.amount_paid ?? item?.amount ?? 0)),
      0
    );
    const balanceAmount = Math.max(0, semFee - paidAmount);

    return {
      semester: sem.number,
      semesterNumber: sem.number,
      label: sem.label,
      shortLabel: sem.shortLabel,
      fee_amount: semFee,
      amount: semFee,
      paid_amount: paidAmount,
      paidAmount,
      balance_amount: balanceAmount,
      balanceAmount,
      installments_count: semRows.length,
    };
  });
}

export function normalizeSemesterSplitRecords(
  recordsOrPlan,
  courseName = '',
  installments = []
) {
  if (Array.isArray(recordsOrPlan) && recordsOrPlan.length > 0) {
    return recordsOrPlan.map((rec, idx) => {
      const semNum = Number(rec?.semester ?? rec?.semesterNumber ?? idx + 1);
      const feeAmount = Math.max(
        0,
        Math.round(Number(rec?.fee_amount ?? rec?.amount ?? rec?.fee ?? 0))
      );
      const paidAmount = Math.max(
        0,
        Math.round(Number(rec?.paid_amount ?? rec?.paidAmount ?? rec?.paid ?? 0))
      );
      const balanceAmount = Math.max(0, feeAmount - paidAmount);
      return {
        ...rec,
        semester: semNum,
        semesterNumber: semNum,
        label: rec?.label || `Semester ${semNum}`,
        shortLabel: rec?.shortLabel || `Sem ${semNum}`,
        fee_amount: feeAmount,
        amount: feeAmount,
        paid_amount: paidAmount,
        paidAmount,
        balance_amount: balanceAmount,
        balanceAmount,
      };
    });
  }

  const normalizedPlan = normalizeFeePlan(recordsOrPlan, courseName);
  return buildSemesterSplitRecords(normalizedPlan.total_fee, installments);
}

export function normalizeSemesterSplit(
  recordsOrPlan,
  courseName = '',
  installments = []
) {
  return normalizeSemesterSplitRecords(recordsOrPlan, courseName, installments);
}

export function formatCurrency(amount) {
  const num = Math.round(Number(amount) || 0);
  return `Rs. ${num.toLocaleString('en-IN')}/-`;
}