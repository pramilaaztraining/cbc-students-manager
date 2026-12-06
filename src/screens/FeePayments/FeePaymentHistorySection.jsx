/**
 * ============================================================================
 * @file FeePaymentHistorySection.jsx
 * @description Renders the "Payment history & Schedule" card with Course Fee
 *              and Other fee category tabs, semester filtering, installment
 *              payment ledger table, and safe array guards so undefined props
 *              never trigger `.length` runtime errors.
 * ============================================================================
 */

import React, { useState, useMemo } from 'react';
import { formatCurrency } from './feeStructure';
import './FeePaymentHistorySection.css';

export default function FeePaymentHistorySection({
    selectedStudent = null,
    selectedCourse = '',
    selectedSemester = 'all',
    installments = [],
    payments = [],
    entries = [],
    records = [],
    loading = false,
    canEdit = false,
    onOpenPayDrawer,
}) {
    // Active category sub-tab: 'course' ('Course Fee') or 'other' ('Other')
    const [activeCategoryTab, setActiveCategoryTab] = useState('course');

    // Safely merge whichever payment array prop was supplied
    const safePaymentsList = useMemo(() => {
        if (Array.isArray(installments) && installments.length > 0) {
            return installments;
        }
        if (Array.isArray(payments) && payments.length > 0) return payments;
        if (Array.isArray(entries) && entries.length > 0) return entries;
        if (Array.isArray(records) && records.length > 0) return records;
        return Array.isArray(installments) ? installments : [];
    }, [installments, payments, entries, records]);

    // Filter payment records by category tab and selected semester
    const filteredRows = useMemo(() => {
        return safePaymentsList.filter((item) => {
            const category = String(item?.fee_category || 'Course Fee')
                .trim()
                .toLowerCase();
            const isOther = category === 'other';

            if (activeCategoryTab === 'other' && !isOther) return false;
            if (activeCategoryTab === 'course' && isOther) return false;

            if (selectedSemester !== 'all') {
                const semNum = Number(item?.semester);
                if (semNum !== Number(selectedSemester)) return false;
            }

            return true;
        });
    }, [safePaymentsList, activeCategoryTab, selectedSemester]);

    // Format date string cleanly (YYYY-MM-DD -> DD MMM YYYY)
    const formatPaymentDate = (rawDate) => {
        if (!rawDate) return '—';
        const parsed = new Date(rawDate);
        if (Number.isNaN(parsed.getTime())) return String(rawDate);
        return parsed.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    return (
        <section className="fp-history-card">
            {/* Header Row with Category Switcher & Optional Admin Add Button */}
            <div className="fp-history-header">
                <div>
                    <h3 className="fp-history-title">Payment history &amp; Schedule</h3>
                    <div className="fp-history-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeCategoryTab === 'course'}
                            className={`fp-history-tab ${activeCategoryTab === 'course' ? 'is-active' : ''
                                }`}
                            onClick={() => setActiveCategoryTab('course')}
                        >
                            Course Fee
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeCategoryTab === 'other'}
                            className={`fp-history-tab ${activeCategoryTab === 'other' ? 'is-active' : ''
                                }`}
                            onClick={() => setActiveCategoryTab('other')}
                        >
                            Other
                        </button>
                    </div>
                </div>

                {canEdit && selectedStudent && onOpenPayDrawer && (
                    <button
                        type="button"
                        className="fp-history-add-btn"
                        onClick={() =>
                            onOpenPayDrawer({
                                semester:
                                    selectedSemester === 'all' ? 1 : Number(selectedSemester),
                                suggestedAmount: 0,
                            })
                        }
                    >
                        + Record Installment
                    </button>
                )}
            </div>

            {/* Loading State */}
            {loading ? (
                <div className="fp-history-empty-box">
                    Loading payment records for {selectedCourse || 'course'}...
                </div>
            ) : filteredRows.length === 0 ? (
                /* Empty State Box */
                <div className="fp-history-empty-box">
                    No {activeCategoryTab === 'other' ? 'other fee' : 'course fee'}{' '}
                    installment entries recorded for this selection yet.
                </div>
            ) : (
                /* Recorded Installments Table */
                <div className="fp-history-table-wrap">
                    <table className="fp-history-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Date</th>
                                <th>Semester</th>
                                <th>Category</th>
                                <th>Payment Mode</th>
                                <th>Transaction / Ref</th>
                                <th className="is-right">Amount Paid</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRows.map((row, idx) => (
                                <tr key={row.id || `${row.payment_date || idx}-${idx}`}>
                                    <td>{idx + 1}</td>
                                    <td>{formatPaymentDate(row.payment_date || row.created_at)}</td>
                                    <td>
                                        {row.semester ? `Semester ${row.semester}` : 'General'}
                                    </td>
                                    <td>{row.fee_category || 'Course Fee'}</td>
                                    <td>{row.payment_mode || 'PhonePe / UPI'}</td>
                                    <td>{row.transaction_id || row.receipt_no || '—'}</td>
                                    <td className="is-right fp-history-amount">
                                        {formatCurrency(row.amount_paid ?? row.amount ?? 0)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}