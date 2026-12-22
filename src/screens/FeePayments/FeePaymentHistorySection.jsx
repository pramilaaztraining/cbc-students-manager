/**
 * ============================================================================
 * @file src/screens/FeePayments/FeePaymentHistorySection.jsx
 * @description Renders the "Payment history & Schedule" card with Course Fee
 *              and Other fee category tabs, respecting BTC/free exemptions.
 * ============================================================================
 */

import React, { useState, useMemo } from 'react';
import { formatCurrency, isFreeCourse } from './feeUtils';
import './FeePaymentHistorySection.css';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/;

function formatPaymentDate(rawDate) {
  if (!rawDate) return '—';
  const str = String(rawDate).trim();
  const dateOnlyMatch = str.match(DATE_ONLY_REGEX);
  const parsed = dateOnlyMatch
    ? new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3])
      )
    : new Date(rawDate);

  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function FeePaymentHistorySection({
  selectedStudent = null,
  selectedCourse = '',
  selectedSemester = 'all',
  schedule = null,
  installments = [],
  payments = [],
  entries = [],
  records = [],
  loading = false,
  canEdit = false,
  onOpenPayDrawer,
}) {
  const [activeCategoryTab, setActiveCategoryTab] = useState('course');

  const freeCourse = isFreeCourse(
    selectedStudent?.course || selectedCourse,
    schedule
  );

  const safePaymentsList = useMemo(() => {
    if (Array.isArray(installments) && installments.length > 0) {
      return installments;
    }
    if (Array.isArray(payments) && payments.length > 0) return payments;
    if (Array.isArray(entries) && entries.length > 0) return entries;
    if (Array.isArray(records) && records.length > 0) return records;
    return Array.isArray(installments) ? installments : [];
  }, [installments, payments, entries, records]);

  const filteredRows = useMemo(() => {
    return safePaymentsList.filter((item) => {
      const category = String(item?.fee_category || 'Course Fee')
        .trim()
        .toLowerCase();
      const isOther = category === 'other';

      if (activeCategoryTab === 'other' && !isOther) return false;
      if (activeCategoryTab === 'course' && isOther) return false;

      if (selectedSemester !== 'all') {
        const semNum = Number(item?.semester_number ?? item?.semester);
        if (semNum !== Number(selectedSemester)) return false;
      }

      return true;
    });
  }, [safePaymentsList, activeCategoryTab, selectedSemester]);

  const totalFilteredAmount = useMemo(
    () =>
      filteredRows.reduce(
        (sum, row) => sum + (Number(row?.amount_paid ?? row?.amount ?? 0) || 0),
        0
      ),
    [filteredRows]
  );

  return (
    <section className="fp-history-card">
      <div className="fp-history-header">
        <div>
          <h3 className="fp-history-title">Payment history &amp; Schedule</h3>
          <div className="fp-history-tabs" role="tablist" aria-label="Fee category">
            <button
              id="fp-history-tab-course"
              type="button"
              role="tab"
              aria-selected={activeCategoryTab === 'course'}
              className={`fp-history-tab ${
                activeCategoryTab === 'course' ? 'is-active' : ''
              }`}
              onClick={() => setActiveCategoryTab('course')}
            >
              Course Fee
            </button>
            <button
              id="fp-history-tab-other"
              type="button"
              role="tab"
              aria-selected={activeCategoryTab === 'other'}
              className={`fp-history-tab ${
                activeCategoryTab === 'other' ? 'is-active' : ''
              }`}
              onClick={() => setActiveCategoryTab('other')}
            >
              Other
            </button>
          </div>
        </div>

        {!freeCourse && canEdit && selectedStudent && onOpenPayDrawer && (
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

      <div
        role="tabpanel"
        aria-labelledby={
          activeCategoryTab === 'other'
            ? 'fp-history-tab-other'
            : 'fp-history-tab-course'
        }
      >
        {loading ? (
          <div className="fp-history-empty-box">
            Loading payment records for {selectedCourse || 'course'}...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="fp-history-empty-box">
            {freeCourse && activeCategoryTab === 'course'
              ? `${selectedCourse || 'BTC'} is fee-exempt (Rs. 0/-) — no course fee installments apply.`
              : `No ${activeCategoryTab === 'other' ? 'other fee' : 'course fee'} installment entries recorded for this selection yet.`}
          </div>
        ) : (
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
                  <th>Status</th>
                  <th className="is-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, idx) => {
                  const semLabel = row.semester_number ?? row.semester;
                  const amountValue =
                    Number(row.amount_paid ?? row.amount ?? 0) || 0;
                  return (
                    <tr key={row.id || `${row.payment_date || idx}-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>
                        {formatPaymentDate(row.payment_date || row.created_at)}
                      </td>
                      <td>{semLabel ? `Semester ${semLabel}` : 'General'}</td>
                      <td>{row.fee_category || 'Course Fee'}</td>
                      <td>{row.payment_mode || 'PhonePe / UPI'}</td>
                      <td>
                        {row.transaction_ref ||
                          row.transaction_id ||
                          row.receipt_no ||
                          '—'}
                      </td>
                      <td>{row.status || 'Paid'}</td>
                      <td className="is-right fp-history-amount">
                        {formatCurrency(amountValue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="7">
                    Total ({filteredRows.length}{' '}
                    {filteredRows.length === 1 ? 'entry' : 'entries'})
                  </td>
                  <td className="is-right fp-history-amount">
                    {formatCurrency(totalFilteredAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}