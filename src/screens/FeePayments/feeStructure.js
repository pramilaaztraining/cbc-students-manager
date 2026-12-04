/**
 * @file src/screens/FeePayments/feeStructure.js
 * @description Uniform CBC fee structure rules, course helpers, 4-semester fee splitting,
 *              and legacy semester record normalization (BTC and C.Th excluded as free).
 */

export const COURSES = ['D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
export const SEMESTERS = [1, 2, 3, 4];

export const APPLICATION_ADMISSION_FEE = 1000;
export const MONTHLY_TUITION_FEE = 500;
export const COURSE_MONTHS = 24;
export const UNIFORM_GRAD_CERT_MEMO_FEE = 5000;

export const normalizeCourseKey = (course) => {
    const raw = String(course || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '');
    if (raw === 'M.MIN' || raw === 'M.DIV' || raw === 'M.MIN/M.DIV') {
        return 'M.MIN/M.DIV';
    }
    return raw;
};

export const isTuitionFreeCourse = (course) => {
    const key = normalizeCourseKey(course);
    return key === 'BTC' || key === 'C.TH';
};

export const getGraduationCertFeeByCourse = (course) => {
    if (isTuitionFreeCourse(course)) return 0;
    return UNIFORM_GRAD_CERT_MEMO_FEE;
};

export const getDefaultTotalFeeForCourse = (course) => {
    if (isTuitionFreeCourse(course)) return 0;
    const tuitionTotal = MONTHLY_TUITION_FEE * COURSE_MONTHS;
    return APPLICATION_ADMISSION_FEE + tuitionTotal + UNIFORM_GRAD_CERT_MEMO_FEE;
};

/**
 * Splits a total course fee across N semesters (default 4), distributing any
 * rupee remainder across earlier semesters so the sum equals totalCourseFee.
 */
export const splitTotalFeeAcrossSemesters = (totalCourseFee, semesterCount = 4) => {
    const total = Math.max(0, Math.round(Number(totalCourseFee) || 0));
    const count = Math.max(1, Number(semesterCount) || 4);
    const base = Math.floor(total / count);
    const remainder = total % count;

    return Array.from({ length: count }, (_, idx) => ({
        semester_number: idx + 1,
        amount: base + (idx < remainder ? 1 : 0),
    }));
};

/**
 * Normalizes a student's 4 semester fee records when all 4 semesters share
 * identical full-course amounts instead of individual 1/4 semester shares.
 */
export const normalizeSemesterSplitRecords = (records = []) => {
    if (!Array.isArray(records) || records.length === 0) return [];

    if (records.length === 4) {
        const firstTotal = Number(records[0]?.total_fee || 0);
        const allEqual =
            firstTotal > 0 && records.every((r) => Number(r.total_fee || 0) === firstTotal);

        if (allEqual) {
            const split = splitTotalFeeAcrossSemesters(firstTotal, 4);
            const canSafelySplit = records.every((rec, idx) => {
                const semShare = split[idx].amount;
                return Number(rec.amount_paid || 0) <= semShare;
            });

            if (canSafelySplit) {
                return records.map((rec, idx) => {
                    const semTotal = split[idx].amount;
                    const paid = Number(rec.amount_paid || 0);
                    return {
                        ...rec,
                        total_fee: semTotal,
                        pending_fee: Math.max(0, semTotal - paid),
                    };
                });
            }
        }
    }

    return records;
};