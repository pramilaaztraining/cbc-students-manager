/**
 * @file src/screens/FeePayments/FeePaymentDetailsCard.jsx
 * @description Payment summary ring, fee breakdown boxes, and 4-semester split strip.
 */

import React from 'react';

export default function FeePaymentDetailsCard({
    selectedStudentObj,
    activeSemester,
    onSelectSemester,
    paymentSummary,
    fullCourseTotal,
    sortedFeeRecords,
    isFeePlanInitialized,
    selectedStudentId,
    isAdmin,
    onTogglePayModal,
}) {
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (paymentSummary.pct / 100) * circumference;

    const studentName = selectedStudentObj
        ? [
            selectedStudentObj.title_prefix,
            selectedStudentObj.first_name,
            selectedStudentObj.last_name,
        ]
            .filter(Boolean)
            .join(' ')
        : '';

    const canPay =
        Boolean(selectedStudentId) &&
        isFeePlanInitialized &&
        (paymentSummary.balance > 0 || isAdmin);

    return (
        <div className="lms-payment-card">
            <div className="lms-payment-card-header">
                <h3>
                    Payment Details
                    {studentName ? ` — ${studentName}` : ''}
                </h3>
                <span>
                    Plan type:{' '}
                    <strong>
                        {activeSemester === 0
                            ? '4-Semester Course Plan'
                            : `Semester ${activeSemester} Payment`}
                    </strong>
                </span>
            </div>

            <div className="lms-payment-card-body">
                <div className="lms-ring-wrapper">
                    <svg width="114" height="114" viewBox="0 0 114 114">
                        <circle cx="57" cy="57" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="10" />
                        <circle
                            cx="57"
                            cy="57"
                            r={radius}
                            fill="none"
                            stroke="#3b82f6"
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            transform="rotate(-90 57 57)"
                        />
                    </svg>
                    <div className="lms-ring-label">
                        <span>{activeSemester === 0 ? 'Course' : `Sem ${activeSemester}`}</span>
                        <span>Fees</span>
                        <strong>{paymentSummary.pct}%</strong>
                    </div>
                </div>

                <div className="lms-amount-stack">
                    <div className="lms-amount-box lms-amount-box--muted">
                        <span className="lms-amount-title">
                            {activeSemester === 0
                                ? 'Total Course Fees (All 4 Semesters)'
                                : `Semester ${activeSemester} Fee (of Rs. ${fullCourseTotal.toLocaleString('en-IN')}/- Total Course Fee)`}
                        </span>
                        <strong className="lms-amount-val">
                            Rs. {paymentSummary.total.toLocaleString('en-IN')}/-
                        </strong>
                    </div>

                    <div className="lms-amount-box">
                        <span className="lms-amount-title">
                            Paid Amount ({paymentSummary.instPaid} Installment(s) Paid)
                        </span>
                        <strong className="lms-amount-val">
                            Rs. {paymentSummary.paid.toLocaleString('en-IN')}/-
                        </strong>
                    </div>

                    <div className="lms-amount-box lms-amount-box--balance">
                        <div>
                            <span className="lms-amount-title">
                                Balance Amount ({paymentSummary.instPending} Installment(s) Pending)
                            </span>
                            <strong className="lms-amount-val">
                                Rs. {paymentSummary.balance.toLocaleString('en-IN')}/-
                            </strong>
                        </div>

                        <button
                            type="button"
                            className={`lms-pay-btn ${canPay ? 'active' : ''}`}
                            disabled={!canPay}
                            onClick={onTogglePayModal}
                        >
                            Pay
                        </button>
                    </div>
                </div>
            </div>

            {sortedFeeRecords.length > 0 && (
                <div className="lms-sem-split-grid">
                    {sortedFeeRecords.map((rec) => {
                        const semNum = Number(rec.semester_number);
                        const semTotal = Number(rec.total_fee || 0);
                        const semPaid = Number(rec.amount_paid || 0);
                        const semBal = Number(rec.pending_fee || 0);
                        const isCurrentSem = Number(activeSemester) === semNum;

                        return (
                            <button
                                key={rec.id || semNum}
                                type="button"
                                className={`lms-sem-split-card ${isCurrentSem ? 'active' : ''}`}
                                onClick={() => onSelectSemester(semNum)}
                            >
                                <div className="lms-sem-split-top">
                                    <span>Semester {semNum}</span>
                                    <span
                                        className={`lms-sem-split-status ${!isFeePlanInitialized
                                                ? 'draft'
                                                : semBal <= 0 && semTotal > 0
                                                    ? 'paid'
                                                    : 'due'
                                            }`}
                                    >
                                        {!isFeePlanInitialized
                                            ? 'Draft'
                                            : semBal <= 0 && semTotal > 0
                                                ? 'Paid'
                                                : `Due: Rs. ${semBal.toLocaleString('en-IN')}`}
                                    </span>
                                </div>
                                <strong className="lms-sem-split-amt">
                                    Rs. {semTotal.toLocaleString('en-IN')}/-
                                </strong>
                                <span className="lms-sem-split-sub">
                                    Paid: Rs. {semPaid.toLocaleString('en-IN')}/-
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}