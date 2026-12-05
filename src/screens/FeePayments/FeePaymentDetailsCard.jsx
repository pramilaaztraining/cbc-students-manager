/**
 * @file src/screens/FeePayments/FeePaymentDetailsCard.jsx
 * @description Renders the circular payment progress ring, total/paid/balance
 *              fee summary boxes, a centered popup modal displaying the static
 *              PhonePe QR code from assets/images on "Pay", and the 4-semester
 *              quick selector strip.
 */

import React, { useEffect, useState } from 'react';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';
import './FeePaymentDetailsCard.css';

export default function FeePaymentDetailsCard({
    selectedStudentObj,
    activeSemester,
    onSelectSemester,
    paymentSummary,
    fullCourseTotal,
    sortedFeeRecords,
    isFeePlanInitialized,
    selectedStudentId,
    upiPayload,
}) {
    // SVG circle geometry for the progress ring
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (paymentSummary.pct / 100) * circumference;

    // Controls visibility of the centered PhonePe QR popup modal
    const [isQrPopupOpen, setIsQrPopupOpen] = useState(false);
    const [copiedUpi, setCopiedUpi] = useState(false);

    // Build display name when a student record is selected
    const studentName = selectedStudentObj
        ? [
            selectedStudentObj.title_prefix,
            selectedStudentObj.first_name,
            selectedStudentObj.last_name,
        ]
            .filter(Boolean)
            .join(' ')
        : '';

    // Allow payment action whenever there is a positive balance; if a specific student
    // is selected, require their fee plan to be initialized first
    const canPay =
        Number(paymentSummary.balance || 0) > 0 &&
        (Boolean(selectedStudentId) ? isFeePlanInitialized : true);

    // Close the popup automatically if balance drops to zero or student/semester changes
    useEffect(() => {
        if (!canPay) {
            setIsQrPopupOpen(false);
        }
    }, [canPay, activeSemester, selectedStudentId]);

    // Support closing the popup via Escape key when open
    useEffect(() => {
        if (!isQrPopupOpen) return;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsQrPopupOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isQrPopupOpen]);

    const handleOpenQrPopup = () => {
        if (!canPay) return;
        setCopiedUpi(false);
        setIsQrPopupOpen(true);
    };

    const handleCloseQrPopup = () => {
        setIsQrPopupOpen(false);
    };

    const handleCopyUpiId = () => {
        const vpa = upiPayload?.vpa || 'cbc4abc@sbi';
        navigator.clipboard?.writeText(vpa);
        setCopiedUpi(true);
        setTimeout(() => setCopiedUpi(false), 2000);
    };

    const formattedBalance = Number(paymentSummary.balance || 0).toLocaleString('en-IN');
    const payeeName = upiPayload?.payeeName || 'BOLLE SURESH BABU';
    const upiId = upiPayload?.vpa || 'cbc4abc@sbi';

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
                {/* Progress ring showing paid percentage for the active semester or full course */}
                <div className="lms-ring-wrapper">
                    <svg width="114" height="114" viewBox="0 0 114 114">
                        <circle
                            cx="57"
                            cy="57"
                            r={radius}
                            fill="none"
                            stroke="#e2e8f0"
                            strokeWidth="10"
                        />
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

                {/* Stacked fee breakdown: Total Fee, Paid Amount, and Balance Amount + Pay CTA */}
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
                                Rs. {formattedBalance}/-
                            </strong>
                        </div>

                        {/* Opens the centered PhonePe QR popup modal */}
                        <button
                            type="button"
                            className={`lms-pay-btn ${canPay ? 'active' : ''}`}
                            disabled={!canPay}
                            onClick={handleOpenQrPopup}
                        >
                            Pay
                        </button>
                    </div>
                </div>
            </div>

            {/* 4-semester quick selector strip */}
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

            {/* Centered PhonePe QR Popup Modal using static QR from assets/images */}
            {isQrPopupOpen && canPay && (
                <div
                    className="lms-upi-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="lms-upi-modal-title"
                    onClick={handleCloseQrPopup}
                >
                    <div
                        className="lms-upi-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="lms-upi-modal-header">
                            <div>
                                <h4 id="lms-upi-modal-title" className="lms-upi-modal-title">
                                    Scan PhonePe UPI QR Code
                                </h4>
                                <p className="lms-upi-modal-subtitle">
                                    {activeSemester === 0
                                        ? 'All 4 Semesters'
                                        : `Semester ${activeSemester}`}
                                    {studentName ? ` • ${studentName}` : ''}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="lms-upi-modal-close"
                                aria-label="Close UPI QR popup"
                                onClick={handleCloseQrPopup}
                            >
                                ×
                            </button>
                        </div>

                        <div className="lms-upi-modal-body">
                            <div className="lms-upi-modal-qr-frame">
                                <img
                                    src={ProfStefenSureshPhonepeQr}
                                    alt={`PhonePe UPI QR Scanner - ${payeeName}`}
                                    className="lms-upi-modal-qr-img"
                                />
                            </div>

                            <div className="lms-upi-modal-amount">
                                Balance Amount: <strong>Rs. {formattedBalance}/-</strong>
                            </div>

                            <div className="lms-upi-modal-meta">
                                <div>
                                    Payee: <strong>{payeeName}</strong>
                                </div>
                                <div className="lms-upi-modal-vpa-row">
                                    <span>
                                        UPI ID: <strong>{upiId}</strong>
                                    </span>
                                    <button
                                        type="button"
                                        className="lms-upi-copy-btn"
                                        onClick={handleCopyUpiId}
                                    >
                                        {copiedUpi ? 'Copied' : 'Copy UPI ID'}
                                    </button>
                                </div>
                            </div>

                            <div className="lms-upi-modal-actions">
                                <a
                                    href={ProfStefenSureshPhonepeQr}
                                    download="CBC-PhonePe-QR-Scanner.jpg"
                                    className="lms-upi-app-link"
                                >
                                    Download QR
                                </a>
                                <button
                                    type="button"
                                    className="lms-upi-modal-done-btn"
                                    onClick={handleCloseQrPopup}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}