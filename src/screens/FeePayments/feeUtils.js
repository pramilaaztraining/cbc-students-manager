/**
 * ============================================================================
 * @file src/screens/FeePayments/feeUtils.js
 * @description Pure fee math, currency formatting, course constants, and
 *              DB-schedule-backed helpers (replaces removed hardcoded
 *              feeStructure.js).
 * ============================================================================
 */

export const COURSES = ['BTC', 'D.Th', 'B.Th', 'M.Div / M.Min', 'M.Th'];
export const DEFAULT_INSTALLMENTS_PER_SEMESTER = 4;
export const SEMESTERS = [1, 2, 3, 4];

// Legacy totals kept only to detect stale pre-migration semester plans
export const LEGACY_FEE_TOTALS = new Set([
  4000, 12700, 14500, 15700, 17700, 19700,
]);

export function normalizeCourseKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function formatCurrency(amount) {
  const num = Math.round(Number(amount) || 0);
  return `Rs. ${num.toLocaleString('en-IN')}/-`;
}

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

export function getScheduleBreakdown(courseName, schedule = null) {
  const label = schedule?.course_name || courseName || 'Course';
  if (!schedule) {
    return {
      isFree: false,
      courseLabel: label,
      applicationFee: 0,
      monthlyTuitionFee: 0,
      monthsCount: 0,
      totalTuitionFee: 0,
      graduationFee: 0,
      totalCourseFee: 0,
      perSemesterFee: 0,
      installmentsPerSem: DEFAULT_INSTALLMENTS_PER_SEMESTER,
    };
  }

  const isFree = Boolean(schedule.is_free);
  const applicationFee = isFree ? 0 : Number(schedule.application_fee) || 0;
  const monthlyTuitionFee = isFree
    ? 0
    : Number(schedule.monthly_tuition_fee) || 0;
  const monthsCount = isFree ? 0 : Number(schedule.duration_months) || 0;
  const totalTuitionFee = monthlyTuitionFee * monthsCount;
  const graduationFee = isFree ? 0 : Number(schedule.graduation_fee) || 0;
  const computedTotal = applicationFee + totalTuitionFee + graduationFee;
  const totalCourseFee = isFree
    ? 0
    : Number(schedule.total_course_fee) > 0
      ? Number(schedule.total_course_fee)
      : computedTotal;
  const semCount = Math.max(1, Number(schedule.semester_count) || 4);

  return {
    isFree,
    courseLabel: label,
    applicationFee,
    monthlyTuitionFee,
    monthsCount,
    totalTuitionFee,
    graduationFee,
    totalCourseFee,
    perSemesterFee: Math.round(totalCourseFee / semCount),
    installmentsPerSem:
      Math.max(1, Number(schedule.installments_per_sem) || 0) ||
      DEFAULT_INSTALLMENTS_PER_SEMESTER,
  };
}

export function normalizeFeePlan(plan, courseName = '', schedule = null) {
  const breakdown = getScheduleBreakdown(courseName, schedule);
  const rawInstPerSem = Number(plan?.installments_per_semester);
  const installmentsPerSem =
    Number.isFinite(rawInstPerSem) && rawInstPerSem > 0
      ? Math.round(rawInstPerSem)
      : breakdown.installmentsPerSem;

  if (breakdown.isFree) {
    return {
      ...(plan || {}),
      total_fee: 0,
      sem1_fee: 0,
      sem2_fee: 0,
      sem3_fee: 0,
      sem4_fee: 0,
      installments_per_semester: installmentsPerSem,
    };
  }

  const rawTotal = Number(plan?.total_fee);
  const effectiveTotal =
    Number.isFinite(rawTotal) && rawTotal > 0 && !LEGACY_FEE_TOTALS.has(rawTotal)
      ? Math.round(rawTotal)
      : Math.round(breakdown.totalCourseFee);

  const [sem1, sem2, sem3, sem4] = splitTotalAcrossFourSemesters(effectiveTotal);

  return {
    ...(plan || {}),
    total_fee: effectiveTotal,
    sem1_fee: sem1,
    sem2_fee: sem2,
    sem3_fee: sem3,
    sem4_fee: sem4,
    installments_per_semester: installmentsPerSem,
  };
}

export function normalizeSemesterSplitRecords(
  plan,
  courseName = '',
  installments = [],
  schedule = null
) {
  const normalizedPlan = normalizeFeePlan(plan, courseName, schedule);
  const semFees = [
    normalizedPlan.sem1_fee,
    normalizedPlan.sem2_fee,
    normalizedPlan.sem3_fee,
    normalizedPlan.sem4_fee,
  ];
  const list = Array.isArray(installments) ? installments : [];

  return [1, 2, 3, 4].map((semNum, idx) => {
    const semFee = semFees[idx] || 0;
    const paidAmount = list
      .filter((item) => {
        const status = String(item?.status || 'Paid').trim().toLowerCase();
        if (
          status !== 'paid' &&
          status !== 'success' &&
          status !== 'completed'
        ) {
          return false;
        }
        const rawSem = item?.semester_number ?? item?.semester;
        return Number(rawSem) === semNum;
      })
      .reduce(
        (sum, item) =>
          sum + Math.max(0, Number(item?.amount_paid ?? item?.amount ?? 0)),
        0
      );

    return {
      semester: semNum,
      semesterNumber: semNum,
      label: `Semester ${semNum}`,
      shortLabel: `Sem ${semNum}`,
      fee_amount: semFee,
      amount: semFee,
      paid_amount: paidAmount,
      paidAmount,
      balance_amount: Math.max(0, semFee - paidAmount),
      balanceAmount: Math.max(0, semFee - paidAmount),
    };
  });
}