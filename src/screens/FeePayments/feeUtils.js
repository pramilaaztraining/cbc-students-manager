/**
 * ============================================================================
 * @file src/screens/FeePayments/feeUtils.js
 * @description Pure fee math, currency formatting, and DB-schedule-backed
 *              helpers. Enforces BTC = free (Rs. 0/-) and Non-BTC = DB fee.
 * ============================================================================
 */

import { isBtcCourse } from '../../utils/courseBatchUtils';

export const FALLBACK_COURSES = [
  'BTC',
  'D.Th',
  'B.Th',
  'M.Div / M.Min',
  'M.Th',
];
export const FALLBACK_INSTALLMENTS_PER_SEMESTER = 4;
export const FALLBACK_SEMESTER_COUNT = 4;

export const LEGACY_FEE_TOTALS = new Set([
  4000, 12700, 14500, 15700, 17700, 19700,
]);

export function normalizeCourseKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isFreeCourse(courseName = '', schedule = null) {
  if (schedule && typeof schedule.is_free === 'boolean') {
    return schedule.is_free || isBtcCourse(courseName || schedule.course_code || schedule.course_name);
  }
  return (
    Boolean(schedule?.is_free_course) ||
    Boolean(schedule?.fee_exempt) ||
    isBtcCourse(courseName || schedule?.course_code || schedule?.course_name)
  );
}

export function formatCurrency(amount) {
  const num = Math.round(Number(amount) || 0);
  return `Rs. ${num.toLocaleString('en-IN')}/-`;
}

export function buildCoursesFromSchedules(schedules = []) {
  const seen = new Map();
  for (const row of Array.isArray(schedules) ? schedules : []) {
    const label = String(row?.course_code || row?.course_name || '').trim();
    if (!label) continue;
    const key = normalizeCourseKey(row?.track_key || label);
    if (!seen.has(key)) {
      seen.set(key, label);
    }
  }
  return Array.from(seen.values());
}

export function getSemestersForSchedule(schedule, records = []) {
  const count = Math.max(
    1,
    Number(schedule?.semester_count) ||
      (Array.isArray(records) && records.length > 0
        ? records.length
        : FALLBACK_SEMESTER_COUNT)
  );
  return Array.from({ length: count }, (_, idx) => idx + 1);
}

export function getInstallmentsPerSemester(schedule, plan, courseName = '') {
  if (isFreeCourse(courseName, schedule)) {
    return 0;
  }

  const fromPlan = Number(plan?.installments_per_semester);
  if (Number.isFinite(fromPlan) && fromPlan > 0) {
    return Math.round(fromPlan);
  }

  const fromSchedule = Number(schedule?.installments_per_sem);
  if (Number.isFinite(fromSchedule) && fromSchedule > 0) {
    return Math.round(fromSchedule);
  }

  return FALLBACK_INSTALLMENTS_PER_SEMESTER;
}

export function splitTotalAcrossSemesters(totalAmount, semesterCount = 4) {
  const total = Math.max(0, Math.round(Number(totalAmount) || 0));
  const count = Math.max(1, Number(semesterCount) || FALLBACK_SEMESTER_COUNT);
  const base = Math.floor(total / count);
  const remainder = total - base * count;

  return Array.from({ length: count }, (_, idx) =>
    base + (idx < remainder ? 1 : 0)
  );
}

export function splitTotalAcrossFourSemesters(totalAmount) {
  return splitTotalAcrossSemesters(totalAmount, 4);
}

export function getScheduleBreakdown(courseName, schedule = null) {
  const label =
    schedule?.course_name || schedule?.course_code || courseName || 'Course';
  const semCount = Math.max(
    1,
    Number(schedule?.semester_count) || FALLBACK_SEMESTER_COUNT
  );
  const free = isFreeCourse(courseName, schedule);

  if (free) {
    return {
      isFree: true,
      courseLabel: label,
      applicationFee: 0,
      monthlyTuitionFee: 0,
      monthsCount: 0,
      totalTuitionFee: 0,
      graduationFee: 0,
      totalCourseFee: 0,
      perSemesterFee: 0,
      semesterCount: semCount,
      installmentsPerSem: 0,
    };
  }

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
      semesterCount: semCount,
      installmentsPerSem: FALLBACK_INSTALLMENTS_PER_SEMESTER,
    };
  }

  const applicationFee = Number(schedule.application_fee) || 0;
  const monthlyTuitionFee = Number(schedule.monthly_tuition_fee) || 0;
  const monthsCount = Number(schedule.duration_months) || 0;
  const totalTuitionFee = monthlyTuitionFee * monthsCount;
  const graduationFee = Number(schedule.graduation_fee) || 0;
  const computedTotal = applicationFee + totalTuitionFee + graduationFee;
  const totalCourseFee =
    Number(schedule.total_course_fee) > 0
      ? Number(schedule.total_course_fee)
      : computedTotal;

  return {
    isFree: false,
    courseLabel: label,
    applicationFee,
    monthlyTuitionFee,
    monthsCount,
    totalTuitionFee,
    graduationFee,
    totalCourseFee,
    perSemesterFee: Math.round(totalCourseFee / semCount),
    semesterCount: semCount,
    installmentsPerSem: getInstallmentsPerSemester(schedule, null, courseName),
  };
}

export function normalizeFeePlan(plan, courseName = '', schedule = null) {
  const breakdown = getScheduleBreakdown(courseName, schedule);
  const semCount = breakdown.semesterCount;

  if (breakdown.isFree) {
    return {
      ...(plan || {}),
      total_fee: 0,
      sem1_fee: 0,
      sem2_fee: 0,
      sem3_fee: 0,
      sem4_fee: 0,
      installments_per_semester: 0,
    };
  }

  const installmentsPerSem = getInstallmentsPerSemester(schedule, plan, courseName);
  const rawTotal = Number(plan?.total_fee);
  const effectiveTotal =
    Number.isFinite(rawTotal) && rawTotal > 0 && !LEGACY_FEE_TOTALS.has(rawTotal)
      ? Math.round(rawTotal)
      : Math.round(breakdown.totalCourseFee);

  const splits = splitTotalAcrossSemesters(effectiveTotal, semCount);

  return {
    ...(plan || {}),
    total_fee: effectiveTotal,
    sem1_fee: splits[0] || 0,
    sem2_fee: splits[1] || 0,
    sem3_fee: splits[2] || 0,
    sem4_fee: splits[3] || 0,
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
  const semesters = getSemestersForSchedule(schedule, []);
  const semFees = splitTotalAcrossSemesters(
    normalizedPlan.total_fee,
    semesters.length
  );
  const list = Array.isArray(installments) ? installments : [];

  return semesters.map((semNum, idx) => {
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