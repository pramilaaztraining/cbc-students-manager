/**
 * ============================================================================
 * @file FeePaymentDetailsCard.jsx
 * @description Displays student fee summary, circular completion progress ring,
 *              clickable 4-semester breakdown cards, official "Fee structure
 *              of CBC" breakdown box, and the PhonePe UPI QR payment modal.
 * ============================================================================
 */

import React, { useState, useMemo } from 'react';
import {
  CBC_APPLICATION_ADMISSION_FEE,
  CBC_MONTHLY_TUITION_FEE,
  GRADUATION_FEES_BY_COURSE,
  getCourseFeeBreakdown,
  splitTotalAcrossFourSemesters,
  normalizeCourseKey,
} from './feeStructure';
import './FeePaymentDetailsCard.css';

const UPI_ID = 'cbc4abc@sbi';
const UPI_PAYEE_NAME = 'BOLLE SURESH BABU';

export default function FeePaymentDetailsCard({
  selectedStudent,
  selectedCourse = '',
  selectedSemester = 'all',
  onSelectSemester,
  feePlan = null,
  installments = [],
  onOpenPayDrawer,
  canRecordPayments = false,
}) {
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const activeCourse = selectedStudent?.course || selectedCourse || 'B.Th';
  const feeBreakdown = useMemo(
    () => getCourseFeeBreakdown(activeCourse),
    [activeCourse]
  );

  // Use persisted custom plan total if set (and > 0), otherwise default to the CBC rule total
  const effectiveTotalCourseFee = useMemo(() => {
    if (feeBreakdown.isFree) return 0;
    const planTotal = Number(feePlan?.total_fee);
    if (Number.isFinite(planTotal) && planTotal > 0 && planTotal !== 4000) {
      return Math.round(planTotal);
    }
    return feeBreakdown.totalCourseFee;
  }, [feeBreakdown, feePlan]);

  // Split total course fee across Semester 1 - Semester 4
  const semesterTotals = useMemo(() => {
    if (feeBreakdown.isFree) return [0, 0, 0, 0];
    const s1 = Number(feePlan?.sem1_fee);
    const s2 = Number(feePlan?.sem2_fee);
    const s3 = Number(feePlan?.sem3_fee);
    const s4 = Number(feePlan?.sem4_fee);
    const sumSems = s1 + s2 + s3 + s4;

    if (
      Number.isFinite(sumSems) &&
      sumSems > 0 &&
      sumSems === effectiveTotalCourseFee
    ) {
      return [s1, s2, s3, s4];
    }
    return splitTotalAcrossFourSemesters(effectiveTotalCourseFee);
  }, [feeBreakdown.isFree, feePlan, effectiveTotalCourseFee]);

  // Calculate paid amounts per semester and overall
  const paymentMetrics = useMemo(() => {
    const courseInstallments = (Array.isArray(installments) ? installments : []).filter(
      (item) => {
        const cat = String(item?.fee_category || 'Course Fee').toLowerCase();
        return cat !== 'other';
      }
    );

    const paidBySem = [0, 0, 0, 0];
    const countBySem = [0, 0, 0, 0];
    let unallocatedPaid = 0;

    courseInstallments.forEach((inst) => {
      const amt = Math.max(0, Number(inst?.amount_paid ?? inst?.amount ?? 0));
      const semNum = Number(inst?.semester);
      if (semNum >= 1 && semNum <= 4) {
        paidBySem[semNum - 1] += amt;
        countBySem[semNum - 1] += 1;
      } else {
        unallocatedPaid += amt;
      }
    });

    // Distribute any unallocated course payments sequentially across Semesters 1..4
    let remainingPool = unallocatedPaid;
    for (let i = 0; i < 4 && remainingPool > 0; i += 1) {
      const dueInSem = Math.max(0, semesterTotals[i] - paidBySem[i]);
      const applied = Math.min(dueInSem, remainingPool);
      paidBySem[i] += applied;
      remainingPool -= applied;
    }
    if (remainingPool > 0) {
      paidBySem[3] += remainingPool;
    }

    const totalPaid = paidBySem.reduce((acc, v) => acc + v, 0);
    const totalInstallmentsCount = courseInstallments.length;

    return {
      paidBySem,
      countBySem,
      totalPaid,
      totalInstallmentsCount,
    };
  }, [installments, semesterTotals]);

  const activeSemIndex = useMemo(() => {
    const num = Number(selectedSemester);
    return num >= 1 && num <= 4 ? num - 1 : -1;
  }, [selectedSemester]);

  const displayedTargetFee =
    activeSemIndex >= 0
      ? semesterTotals[activeSemIndex]
      : effectiveTotalCourseFee;

  const displayedPaidAmount =
    activeSemIndex >= 0
      ? paymentMetrics.paidBySem[activeSemIndex]
      : paymentMetrics.totalPaid;

  const displayedBalanceAmount = Math.max(
    0,
    displayedTargetFee - displayedPaidAmount
  );

  const installmentsPerSem = Math.max(
    1,
    Number(feePlan?.installments_per_semester) || 6
  );
  const expectedInstallments =
    activeSemIndex >= 0 ? installmentsPerSem : installmentsPerSem * 4;
  const completedInstallments =
    activeSemIndex >= 0
      ? paymentMetrics.countBySem[activeSemIndex]
      : paymentMetrics.totalInstallmentsCount;
  const pendingInstallments = Math.max(
    0,
    expectedInstallments - completedInstallments
  );

  const completionPercent = useMemo(() => {
    if (displayedTargetFee <= 0) return feeBreakdown.isFree ? 100 : 0;
    return Math.min(
      100,
      Math.max(0, Math.round((displayedPaidAmount / displayedTargetFee) * 100))
    );
  }, [displayedTargetFee, displayedPaidAmount, feeBreakdown.isFree]);

  // SVG Ring Geometry
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (completionPercent / 100) * ringCircumference;

  const studentDisplayName = selectedStudent
    ? `${selectedStudent.title_prefix ? `${selectedStudent.title_prefix} ` : ''}${
        selectedStudent.first_name || ''
      } ${selectedStudent.last_name || ''}`.trim()
    : `${activeCourse} Course Fee Schedule`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2200);
    } catch {
      setCopiedUpi(false);
    }
  };

  return (
    <section className="fp-details-card">
      {/* Header Row */}
      <div className="fp-details-header">
        <div>
          <h3 className="fp-details-title">
            Payment Details — {studentDisplayName}
          </h3>
          {feePlan?.academic_year && (
            <span className="fp-academic-year-sub">
              Academic Year: <strong>{feePlan.academic_year}</strong>
            </span>
          )}
        </div>

        <div className="fp-details-header-badges">
          <span className="fp-plan-type-pill">
            Plan type:{' '}
            <strong>
              {activeSemIndex >= 0
                ? `Semester ${activeSemIndex + 1} Payment`
                : 'All 4 Semesters'}
            </strong>
          </span>
        </div>
      </div>

      {/* Progress Ring + 3 Summary Rows */}
      <div className="fp-summary-layout">
        {/* Circular Progress Ring */}
        <div className="fp-progress-ring-wrap">
          <svg
            className="fp-progress-ring-svg"
            width="98"
            height="98"
            viewBox="0 0 98 98"
            aria-label={`${completionPercent}% fees paid`}
          >
            <circle
              className="fp-ring-track"
              cx="49"
              cy="49"
              r={ringRadius}
              strokeWidth="9"
              fill="transparent"
            />
            <circle
              className="fp-ring-fill"
              cx="49"
              cy="49"
              r={ringRadius}
              strokeWidth="9"
              fill="transparent"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 49 49)"
            />
          </svg>
          <div className="fp-ring-center-text">
            <span className="fp-ring-label">
              {activeSemIndex >= 0 ? `Sem ${activeSemIndex + 1}` : 'Total'}
              <br />
              Fees
            </span>
            <strong className="fp-ring-percent">{completionPercent}%</strong>
          </div>
        </div>

        {/* Summary Boxes */}
        <div className="fp-summary-bars">
          {/* Row 1: Target Fee */}
          <div className="fp-summary-bar is-target">
            <span className="fp-bar-label">
              {activeSemIndex >= 0
                ? `Semester ${activeSemIndex + 1} Fee (of Rs. ${effectiveTotalCourseFee.toLocaleString(
                    'en-IN'
                  )}/- Total Course Fee)`
                : `Total 4-Semester Course Fee (${activeCourse})`}
            </span>
            <strong className="fp-bar-amount">
              Rs. {displayedTargetFee.toLocaleString('en-IN')}/-
            </strong>
          </div>

          {/* Row 2: Paid Amount */}
          <div className="fp-summary-bar is-paid">
            <span className="fp-bar-label">
              Paid Amount ({completedInstallments} Installment(s) Paid)
            </span>
            <strong className="fp-bar-amount is-paid">
              Rs. {displayedPaidAmount.toLocaleString('en-IN')}/-
            </strong>
          </div>

          {/* Row 3: Balance Amount + Pay Button */}
          <div className="fp-summary-bar is-balance">
            <div className="fp-balance-left">
              <span className="fp-bar-label">
                Balance Amount ({pendingInstallments} Installment(s) Pending)
              </span>
              <strong className="fp-bar-amount is-balance">
                Rs. {displayedBalanceAmount.toLocaleString('en-IN')}/-
              </strong>
            </div>

            {!feeBreakdown.isFree && (
              <div className="fp-balance-actions">
                <button
                  type="button"
                  className="fp-upi-qr-btn"
                  onClick={() => setShowQrModal(true)}
                >
                  UPI QR
                </button>
                {canRecordPayments && onOpenPayDrawer && (
                  <button
                    type="button"
                    className="fp-pay-btn"
                    onClick={() =>
                      onOpenPayDrawer({
                        semester: activeSemIndex >= 0 ? activeSemIndex + 1 : 1,
                        suggestedAmount: displayedBalanceAmount,
                      })
                    }
                  >
                    Pay
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4-Semester Clickable Split Cards */}
      {!feeBreakdown.isFree && (
        <div className="fp-semesters-grid">
          {[0, 1, 2, 3].map((idx) => {
            const semNumber = idx + 1;
            const semFee = semesterTotals[idx];
            const semPaid = paymentMetrics.paidBySem[idx];
            const semDue = Math.max(0, semFee - semPaid);
            const isCardSelected = activeSemIndex === idx;

            return (
              <button
                key={semNumber}
                type="button"
                onClick={() => onSelectSemester?.(String(semNumber))}
                className={`fp-sem-card ${isCardSelected ? 'is-selected' : ''} ${
                  semDue === 0 && semFee > 0 ? 'is-cleared' : ''
                }`}
              >
                <div className="fp-sem-card-top">
                  <span className="fp-sem-card-name">Semester {semNumber}</span>
                  <span
                    className={`fp-sem-due-badge ${
                      semDue === 0 && semFee > 0 ? 'is-paid' : ''
                    }`}
                  >
                    {semDue === 0 && semFee > 0
                      ? 'Paid'
                      : `Due: Rs. ${semDue.toLocaleString('en-IN')}`}
                  </span>
                </div>

                <div className="fp-sem-card-amount">
                  Rs. {semFee.toLocaleString('en-IN')}/-
                </div>

                <div className="fp-sem-card-paid">
                  Paid: Rs. {semPaid.toLocaleString('en-IN')}/-
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Official Fee Structure of CBC Breakdown Card */}
      <div className="cbc-fee-structure-box">
        <div className="cbc-fee-structure-header">
          <h4 className="cbc-fee-structure-title">Fee structure of CBC:</h4>
          {feeBreakdown.isFree ? (
            <span className="cbc-fee-structure-course-pill">
              Selected ({feeBreakdown.courseLabel}): Tuition &amp; Admission Free
            </span>
          ) : (
            <span className="cbc-fee-structure-course-pill">
              Selected ({feeBreakdown.courseLabel}): Rs.{' '}
              {feeBreakdown.totalCourseFee.toLocaleString('en-IN')}/- Total (Rs.{' '}
              {feeBreakdown.perSemesterFee.toLocaleString('en-IN')}/- per Sem)
            </span>
          )}
        </div>

        <ol className="cbc-fee-structure-list">
          <li>
            <strong>Application &amp; Admission fee</strong> -{' '}
            {CBC_APPLICATION_ADMISSION_FEE.toLocaleString('en-IN')}/-rs
          </li>
          <li>
            <strong>Tuition fee (Monthly)</strong> -{' '}
            {CBC_MONTHLY_TUITION_FEE.toLocaleString('en-IN')}/-rs{' '}
            <span className="cbc-fee-structure-muted">
              (24 months = Rs. 7,200/- across 4 semesters)
            </span>
          </li>
          <li>
            <strong>
              Graduation fee, Certificate fee &amp; Marks Memo etc,.
            </strong>{' '}
            –
            <ul className="cbc-fee-graduation-sublist">
              {GRADUATION_FEES_BY_COURSE.map((tier) => {
                const cKey = normalizeCourseKey(activeCourse);
                const isCurrentTier =
                  (tier.key === 'cth_dth' &&
                    (cKey.includes('cth') || cKey.includes('dth'))) ||
                  (tier.key === 'bth' && cKey.includes('bth')) ||
                  (tier.key === 'mdiv' &&
                    (cKey.includes('mdiv') || cKey.includes('mmin'))) ||
                  (tier.key === 'mth' && cKey.includes('mth'));

                return (
                  <li
                    key={tier.key}
                    className={isCurrentTier ? 'is-active-tier' : ''}
                  >
                    <strong>{tier.amount.toLocaleString('en-IN')}/-rs</strong>{' '}
                    for {tier.coursesLabel}
                  </li>
                );
              })}
            </ul>
          </li>
        </ol>
      </div>

      {/* PhonePe UPI QR Payment Modal */}
      {showQrModal && (
        <div
          className="fp-qr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="PhonePe UPI Payment QR"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="fp-qr-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fp-qr-modal-header">
              <div>
                <h4 className="fp-qr-modal-title">Pay Fees via PhonePe / UPI</h4>
                <p className="fp-qr-modal-sub">{UPI_PAYEE_NAME}</p>
              </div>
              <button
                type="button"
                className="fp-qr-close-btn"
                onClick={() => setShowQrModal(false)}
                aria-label="Close QR modal"
              >
                ✕
              </button>
            </div>

            <div className="fp-qr-upi-box">
              <span className="fp-qr-upi-label">UPI ID:</span>
              <code className="fp-qr-upi-id">{UPI_ID}</code>
              <button
                type="button"
                className="fp-qr-copy-btn"
                onClick={handleCopyUpi}
              >
                {copiedUpi ? 'Copied!' : 'Copy UPI ID'}
              </button>
            </div>

            <p className="fp-qr-modal-note">
              After completing the UPI transfer of{' '}
              <strong>
                Rs. {displayedBalanceAmount.toLocaleString('en-IN')}/-
              </strong>
              , share your transaction reference with the CBC Office or record
              the installment in the payment drawer.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}