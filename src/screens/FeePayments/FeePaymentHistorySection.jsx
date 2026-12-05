/**
 * @file src/screens/FeePayments/FeePaymentHistorySection.jsx
 * @description Installment history list filtered by fee category.
 */

import React from 'react';
import './FeePaymentHistorySection.css';

export default function FeePaymentHistorySection({
    historyTab,
    onSelectHistoryTab,
    loading,
    visibleInstallments,
    onDownloadReceiptPdf,
}) {
    return (
        <div className="lms-history-section">
            <h3>Payment history &amp; Schedule</h3>
            <div className="lms-history-tabs">
                {['Course Fee', 'Other'].map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        className={`lms-history-tab ${historyTab === tab ? 'active' : ''}`}
                        onClick={() => onSelectHistoryTab(tab)}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {loading ? (
                <p className="lms-empty-note">Loading payment history...</p>
            ) : visibleInstallments.length === 0 ? (
                <p className="lms-empty-note">
                    No {historyTab.toLowerCase()} installment entries recorded for this selection yet.
                </p>
            ) : (
                <div className="lms-installment-cards">
                    {visibleInstallments.map((inst) => {
                        const stLower = String(inst.status || 'Paid').toLowerCase();
                        return (
                            <div key={inst.id} className="lms-inst-card">
                                <div className="lms-inst-card-top">
                                    <span className={`lms-status-dot lms-status-dot--${stLower}`}>
                                        ● {inst.status || 'Paid'}
                                    </span>
                                </div>

                                <h4 className="lms-inst-title">
                                    {inst.installment_no === 1
                                        ? 'Course fees (Installment,EMI,Downpayment)'
                                        : `Installment ${inst.installment_no}`}{' '}
                                    <span className="lms-sem-chip">Sem {inst.semester_number}</span>
                                </h4>

                                <div className="lms-inst-card-bottom">
                                    <div>
                                        <p>
                                            Payment Date <strong>{String(inst.payment_date).slice(0, 10)}</strong>
                                        </p>
                                        <p>
                                            Payment <strong>Rs. {Number(inst.amount).toLocaleString('en-IN')}/-</strong>
                                        </p>
                                    </div>

                                    {stLower === 'paid' && (
                                        <button
                                            type="button"
                                            className="lms-receipt-btn"
                                            title="Export PDF Receipt"
                                            onClick={() => onDownloadReceiptPdf(inst)}
                                        >
                                            ↓
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}