/**
 * ============================================================================
 * @file FeePaymentDetailsCard.jsx
 * @description Displays student fee summary, a single-line total fee formula
 *              strip right below the header, circular completion progress
 *              ring, clickable 4-semester breakdown cards, and a floating
 *              3-Option Payment Window Modal triggered by clicking "Pay".
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  getCourseFeeBreakdown,
  splitTotalAcrossFourSemesters,
} from './feeStructure';
import './FeePaymentDetailsCard.css';

// Official CBC Payment & Bank Transfer Constants
const UPI_ID = 'cbc4abc@sbi';
const UPI_PAYEE_NAME = 'BOLLE SURESH BABU';
const INTERNATIONAL_EMAIL = 'STEPHENSURESHBABU01@GMAIL.COM';

const BANK_DETAILS = {
  accountName: 'B Suresh Babu',
  accountNumber: '32055012211',
  ifscCode: 'SBIN0002765',
  bankBranch: 'State Bank of India, Nandyal Bazar',
  addressLines: [
    'State Bank of India',
    'Nandyal Bazar Branch',
    'Nandyal, Andhra Pradesh, India',
  ],
  ddPayee: 'Christ Bible College (CBC), Bangalore',
};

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
  // Controls visibility of the floating 3-option Payment Window modal
  const [showPayModal, setShowPayModal] = useState(false);
  // Active window tab inside the modal: 'upi' | 'bank' | 'online'
  const [activePayTab, setActivePayTab] = useState('upi');
  // Tracks which field ("upi", "account", or "ifsc") was just copied
  const [copiedField, setCopiedField] = useState('');

  // Close the floating modal on Escape key press
  useEffect(() => {
    if (!showPayModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowPayModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPayModal]);

  // Resolve the active course from the selected student or top filter bar
  const activeCourse = selectedStudent?.course || selectedCourse || 'B.Th';

  // Compute official CBC fee breakdown (Admission + Tuition + Graduation)
  const feeBreakdown = useMemo(
    () => getCourseFeeBreakdown(activeCourse),
    [activeCourse]
  );

  // Use persisted custom plan total if set (> 0 and not legacy 4000), else CBC default
  const effectiveTotalCourseFee = useMemo(() => {
    if (feeBreakdown.isFree) return 0;
    const planTotal = Number(feePlan?.total_fee);
    if (Number.isFinite(planTotal) && planTotal > 0 && planTotal !== 4000) {
      return Math.round(planTotal);
    }
    return feeBreakdown.totalCourseFee;
  }, [feeBreakdown, feePlan]);

  // Split total course fee evenly across Semester 1 through Semester 4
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

  // Aggregate paid amounts and installment counts across all 4 semesters
  const paymentMetrics = useMemo(() => {
    const courseInstallments = (
      Array.isArray(installments) ? installments : []
    ).filter((item) => {
      const cat = String(item?.fee_category || 'Course Fee').toLowerCase();
      return cat !== 'other';
    });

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

    // Sequentially allocate any semester-agnostic payments from Semester 1 to 4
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

  // Zero-based semester index (0..3) when a specific semester tab is selected, else -1
  const activeSemIndex = useMemo(() => {
    const num = Number(selectedSemester);
    return num >= 1 && num <= 4 ? num - 1 : -1;
  }, [selectedSemester]);

  // Target fee, paid amount, and balance scoped to either selected semester or all 4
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

  // Installment counter metrics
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

  // Percentage completion for the SVG circular progress ring
  const completionPercent = useMemo(() => {
    if (displayedTargetFee <= 0) return feeBreakdown.isFree ? 100 : 0;
    return Math.min(
      100,
      Math.max(0, Math.round((displayedPaidAmount / displayedTargetFee) * 100))
    );
  }, [displayedTargetFee, displayedPaidAmount, feeBreakdown.isFree]);

  // SVG Ring Geometry calculations
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (completionPercent / 100) * ringCircumference;

  // Format header title for either a specific student or course-wide schedule
  const studentDisplayName = selectedStudent
    ? `${selectedStudent.title_prefix ? `${selectedStudent.title_prefix} ` : ''}${
        selectedStudent.first_name || ''
      } ${selectedStudent.last_name || ''}`.trim()
    : `${activeCourse} Course Fee Schedule`;

  // Scannable UPI QR image URL encoded with official CBC UPI ID and Payee Name
  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(
    UPI_ID
  )}&pn=${encodeURIComponent(UPI_PAYEE_NAME)}&cu=INR`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(
    upiDeepLink
  )}`;

  // Copy text helper with temporary "Copied" badge feedback
  const handleCopyText = async (textValue, fieldKey) => {
    try {
      await navigator.clipboard.writeText(textValue);
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(''), 2200);
    } catch {
      setCopiedField('');
    }
  };

  // Download a printable PhonePe / UPI QR PNG file
  const handleDownloadQrScanner = async () => {
    try {
      const response = await fetch(qrImageUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'CBC_PhonePe_UPI_QR_Scanner.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(qrImageUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // Open the floating modal defaulting to Option 1 (UPI QR)
  const handleOpenPaymentWindow = () => {
    setActivePayTab('upi');
    setShowPayModal(true);
  };

  // Open the admin installment entry drawer from inside the payment window
  const handleProceedToRecordDrawer = () => {
    setShowPayModal(false);
    if (onOpenPayDrawer) {
      onOpenPayDrawer({
        semester: activeSemIndex >= 0 ? activeSemIndex + 1 : 1,
        suggestedAmount: displayedBalanceAmount,
      });
    }
  };

  return (
    <section className="fp-details-card">
      {/* Top Card Header Row */}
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

      {/* Single-Line Total Fee Breakdown Strip (Right Below Header) */}
      <div className="cbc-fee-single-line" role="note">
        {feeBreakdown.isFree ? (
          <span>
            <strong>{feeBreakdown.courseLabel} Fee Structure:</strong>{' '}
            Admission, Tuition &amp; Study Books are{' '}
            <strong>Free (Rs. 0/-)</strong>
          </span>
        ) : (
          <span>
            <strong>{feeBreakdown.courseLabel} Total Fee:</strong> Admission{' '}
            <strong>
              Rs. {feeBreakdown.applicationFee.toLocaleString('en-IN')}
            </strong>{' '}
            + Tuition{' '}
            <strong>
              Rs. {feeBreakdown.totalTuitionFee.toLocaleString('en-IN')}
            </strong>{' '}
            (Rs. {feeBreakdown.monthlyTuitionFee}/mo × {feeBreakdown.monthsCount}{' '}
            mos) + Graduation/Cert{' '}
            <strong>
              Rs. {feeBreakdown.graduationFee.toLocaleString('en-IN')}
            </strong>{' '}
            ={' '}
            <strong className="cbc-fee-single-total">
              Rs. {feeBreakdown.totalCourseFee.toLocaleString('en-IN')}/-
            </strong>{' '}
            <span className="cbc-fee-single-sem">
              (Rs. {feeBreakdown.perSemesterFee.toLocaleString('en-IN')}/- per
              Sem)
            </span>
          </span>
        )}
      </div>

      {/* Circular Progress Ring + 3 Shaded Summary Bars */}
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

        {/* Summary Bars Stack */}
        <div className="fp-summary-bars">
          {/* Bar 1: Target Fee */}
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

          {/* Bar 2: Paid Amount */}
          <div className="fp-summary-bar is-paid">
            <span className="fp-bar-label">
              Paid Amount ({completedInstallments} Installment(s) Paid)
            </span>
            <strong className="fp-bar-amount is-paid">
              Rs. {displayedPaidAmount.toLocaleString('en-IN')}/-
            </strong>
          </div>

          {/* Bar 3: Balance Amount & "Pay" Button */}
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
                  className="fp-pay-btn"
                  onClick={handleOpenPaymentWindow}
                >
                  Pay
                </button>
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

      {/* ====================================================================
          Floating Modal Window with 3 Interactive Payment Option Windows
          ==================================================================== */}
      {showPayModal && (
        <div
          className="cbc-pay-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Fee Payment Options Window"
          onClick={() => setShowPayModal(false)}
        >
          <div
            className="cbc-pay-window"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Window Header Bar */}
            <div className="cbc-pay-window-header">
              <div>
                <span className="cbc-pay-window-kicker">
                  CHRIST BIBLE COLLEGE (CBC) • FEE PAYMENT
                </span>
                <h4 className="cbc-pay-window-title">{studentDisplayName}</h4>
              </div>

              <div className="cbc-pay-window-header-right">
                <div className="cbc-pay-due-chip">
                  <span>Balance Due</span>
                  <strong>
                    Rs. {displayedBalanceAmount.toLocaleString('en-IN')}/-
                  </strong>
                </div>
                <button
                  type="button"
                  className="cbc-pay-window-close"
                  onClick={() => setShowPayModal(false)}
                  aria-label="Close payment window"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* 3 Window Option Switcher Cards */}
            <div className="cbc-pay-option-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activePayTab === 'upi'}
                className={`cbc-pay-tab-btn ${
                  activePayTab === 'upi' ? 'is-active' : ''
                }`}
                onClick={() => setActivePayTab('upi')}
              >
                <span className="cbc-pay-tab-num">01</span>
                <span className="cbc-pay-tab-info">
                  <strong>UPI / PhonePe QR</strong>
                  <small>Instant India Scan &amp; Pay</small>
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activePayTab === 'bank'}
                className={`cbc-pay-tab-btn ${
                  activePayTab === 'bank' ? 'is-active' : ''
                }`}
                onClick={() => setActivePayTab('bank')}
              >
                <span className="cbc-pay-tab-num">02</span>
                <span className="cbc-pay-tab-info">
                  <strong>Bank Transfer / DD</strong>
                  <small>NEFT • IMPS • Demand Draft</small>
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activePayTab === 'online'}
                className={`cbc-pay-tab-btn ${
                  activePayTab === 'online' ? 'is-active' : ''
                }`}
                onClick={() => setActivePayTab('online')}
              >
                <span className="cbc-pay-tab-num">03</span>
                <span className="cbc-pay-tab-info">
                  <strong>Online &amp; International</strong>
                  <small>Portal Entry &amp; Overseas Help</small>
                </span>
              </button>
            </div>

            {/* Active Window Body */}
            <div className="cbc-pay-window-body">
              {/* WINDOW 01: UPI / PhonePe QR Transfer */}
              {activePayTab === 'upi' && (
                <div className="cbc-win-panel cbc-win-upi-layout">
                  <div className="cbc-phonepe-card">
                    <div className="cbc-phonepe-brand-row">
                      <span className="cbc-phonepe-logo-circle">पे</span>
                      <span className="cbc-phonepe-brand-text">PhonePe</span>
                    </div>
                    <div className="cbc-phonepe-accepted">ACCEPTED HERE</div>
                    <div className="cbc-phonepe-scan-hint">
                      Scan &amp; Pay Using PhonePe or Any UPI App
                    </div>

                    <div className="cbc-phonepe-qr-frame">
                      <img
                        src={qrImageUrl}
                        alt="PhonePe UPI QR Code for BOLLE SURESH BABU"
                        className="cbc-phonepe-qr-img"
                      />
                      <span className="cbc-phonepe-qr-center-badge">पे</span>
                    </div>

                    <div className="cbc-phonepe-payee-caption">
                      {UPI_PAYEE_NAME}
                    </div>
                  </div>

                  <div className="cbc-win-upi-details">
                    <span className="cbc-win-badge">
                      QUICK INDIA UPI PAYMENT
                    </span>
                    <h5 className="cbc-win-heading">
                      Scan QR Code or Copy UPI ID
                    </h5>
                    <p className="cbc-win-desc">
                      Open <strong>PhonePe, Google Pay, Paytm, or BHIM</strong>,
                      scan the QR code on the left, and enter{' '}
                      <strong>
                        Rs. {displayedBalanceAmount.toLocaleString('en-IN')}/-
                      </strong>{' '}
                      (or your installment amount).
                    </p>

                    <div className="cbc-upi-id-panel">
                      <div>
                        <span className="cbc-upi-panel-label">
                          OFFICIAL UPI ID
                        </span>
                        <div className="cbc-upi-panel-value">{UPI_ID}</div>
                      </div>
                      <button
                        type="button"
                        className="cbc-copy-pill-btn"
                        onClick={() => handleCopyText(UPI_ID, 'upi')}
                      >
                        {copiedField === 'upi' ? '✓ Copied' : 'Copy UPI ID'}
                      </button>
                    </div>

                    <div className="cbc-win-action-row">
                      <button
                        type="button"
                        className="cbc-purple-action-btn"
                        onClick={handleDownloadQrScanner}
                      >
                        ⬇ Download QR Scanner
                      </button>

                      {canRecordPayments && onOpenPayDrawer && (
                        <button
                          type="button"
                          className="cbc-navy-action-btn"
                          onClick={handleProceedToRecordDrawer}
                        >
                          Record Paid Installment →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* WINDOW 02: Indian Bank Transfer & Demand Draft */}
              {activePayTab === 'bank' && (
                <div className="cbc-win-panel cbc-win-bank-layout">
                  <div className="cbc-bank-navy-panel">
                    <div className="cbc-bank-navy-top">
                      <div>
                        <h5 className="cbc-bank-navy-title">Bank Transfer</h5>
                        <span className="cbc-bank-navy-sub">(India Only)</span>
                      </div>
                      <span className="cbc-bank-tag-pill">NEFT / IMPS / RTGS</span>
                    </div>

                    <div className="cbc-bank-spec-list">
                      <div className="cbc-bank-spec-row">
                        <span>ACCOUNT NAME</span>
                        <strong>{BANK_DETAILS.accountName}</strong>
                      </div>

                      <div className="cbc-bank-spec-row">
                        <span>ACCOUNT NUMBER</span>
                        <div className="cbc-bank-copy-group">
                          <strong className="is-gold">
                            {BANK_DETAILS.accountNumber}
                          </strong>
                          <button
                            type="button"
                            className="cbc-bank-copy-mini"
                            onClick={() =>
                              handleCopyText(
                                BANK_DETAILS.accountNumber,
                                'account'
                              )
                            }
                          >
                            {copiedField === 'account' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      <div className="cbc-bank-spec-row">
                        <span>IFSC CODE</span>
                        <div className="cbc-bank-copy-group">
                          <strong className="is-gold">
                            {BANK_DETAILS.ifscCode}
                          </strong>
                          <button
                            type="button"
                            className="cbc-bank-copy-mini"
                            onClick={() =>
                              handleCopyText(BANK_DETAILS.ifscCode, 'ifsc')
                            }
                          >
                            {copiedField === 'ifsc' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      <div className="cbc-bank-spec-row">
                        <span>BANK &amp; BRANCH</span>
                        <strong>{BANK_DETAILS.bankBranch}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="cbc-bank-side-cards">
                    <div className="cbc-bank-info-box">
                      <div className="cbc-bank-box-label">BANK ADDRESS</div>
                      {BANK_DETAILS.addressLines.map((line) => (
                        <div key={line} className="cbc-bank-box-line">
                          {line}
                        </div>
                      ))}
                    </div>

                    <div className="cbc-bank-info-box">
                      <div className="cbc-bank-box-label">DEMAND DRAFT (DD)</div>
                      <div className="cbc-bank-box-line">
                        Please make DD in favour of:
                      </div>
                      <strong className="cbc-bank-dd-strong">
                        {BANK_DETAILS.ddPayee}
                      </strong>
                    </div>

                    {canRecordPayments && onOpenPayDrawer && (
                      <button
                        type="button"
                        className="cbc-navy-action-btn is-full"
                        onClick={handleProceedToRecordDrawer}
                      >
                        Record Bank / DD Receipt →
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* WINDOW 03: Online Portal & International Support */}
              {activePayTab === 'online' && (
                <div className="cbc-win-panel cbc-win-online-grid">
                  <div className="cbc-online-subcard">
                    <span className="cbc-win-badge">RECOMMENDED &amp; SECURE</span>
                    <h5 className="cbc-win-heading">Online Payment Portal</h5>
                    <p className="cbc-win-desc">
                      Fast and convenient fee payment via net banking,
                      debit/credit cards, and direct office installment entry.
                    </p>

                    <div className="cbc-online-card-actions">
                      <button
                        type="button"
                        className="cbc-navy-action-btn is-full"
                        onClick={
                          canRecordPayments && onOpenPayDrawer
                            ? handleProceedToRecordDrawer
                            : () => setShowPayModal(false)
                        }
                      >
                        {canRecordPayments && onOpenPayDrawer
                          ? 'Pay Now — Record Fee Entry'
                          : 'Pay Now — Secured Online Gateway'}
                      </button>
                    </div>
                  </div>

                  <div className="cbc-online-subcard">
                    <span className="cbc-win-badge is-amber">OUTSIDE INDIA</span>
                    <h5 className="cbc-win-heading">International Assistance</h5>
                    <p className="cbc-win-desc">
                      For fee payments from outside India, our finance and
                      administrative team will guide you through the transfer
                      process.
                    </p>

                    <div className="cbc-online-card-actions">
                      <a
                        href={`mailto:${INTERNATIONAL_EMAIL}?subject=${encodeURIComponent(
                          `CBC Fee Payment Assistance - ${studentDisplayName}`
                        )}`}
                        className="cbc-email-outline-btn"
                      >
                        ✉ {INTERNATIONAL_EMAIL}
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}