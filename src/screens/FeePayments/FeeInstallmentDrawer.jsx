/**
 * @file src/screens/FeePayments/FeeInstallmentDrawer.jsx
 * @description Payment drawer showing PhonePe QR / SBI transfer details and
 *              Admin installment entry form with PostgreSQL persistence.
 */

import React, { useState, useEffect } from 'react';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';
import { SEMESTERS, splitTotalAcrossFourSemesters } from './feeStructure';
import './FeeInstallmentDrawer.css';

const API_BASE = process.env.REACT_APP_API_URL || '';

const getTodayIsoDate = () => new Date().toISOString().slice(0, 10);

export default function FeeInstallmentDrawer({
  isAdmin = false,
  student = null,
  course = '',
  defaultSemester = 1,
  suggestedAmount = 0,
  feePlan = null,
  installmentForm: externalForm,
  setInstallmentForm: externalSetForm,
  getSuggestedInstallmentAmount,
  onSubmit: externalOnSubmit,
  onSaved,
  onClose,
}) {
  const computeDefaultAmount = (semNum) => {
    if (typeof getSuggestedInstallmentAmount === 'function') {
      return getSuggestedInstallmentAmount(semNum);
    }
    if (Number(suggestedAmount) > 0) {
      return Number(suggestedAmount);
    }
    const idx = Math.max(0, Math.min(3, Number(semNum) - 1));
    const splits = splitTotalAcrossFourSemesters(Number(feePlan?.total_fee) || 0);
    return splits[idx] || '';
  };

  const [localForm, setLocalForm] = useState(() => ({
    semester_number: String(defaultSemester || 1),
    fee_category: 'Course Fee',
    amount: computeDefaultAmount(defaultSemester || 1),
    status: 'Paid',
    payment_date: getTodayIsoDate(),
    payment_mode: 'PhonePe / UPI',
    transaction_ref: '',
  }));

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (externalForm) return;
    setLocalForm((prev) => ({
      ...prev,
      semester_number: String(defaultSemester || 1),
      amount: computeDefaultAmount(defaultSemester || 1),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultSemester, suggestedAmount]);

  const formState = externalForm || localForm;
  const updateFormState = externalSetForm || setLocalForm;

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (externalOnSubmit) {
      return externalOnSubmit(e);
    }

    if (!student?.id) {
      setFormError('No student record selected to record installment.');
      return;
    }

    const numericAmount = Number(formState.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter a valid installment amount greater than 0.');
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const res = await fetch(`${API_BASE}/api/fees/installments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: student.id,
          course: student.course || course,
          semester_number: Number(formState.semester_number) || 1,
          semester: Number(formState.semester_number) || 1,
          fee_category: formState.fee_category || 'Course Fee',
          amount: numericAmount,
          amount_paid: numericAmount,
          status: formState.status || 'Paid',
          payment_date: formState.payment_date || getTodayIsoDate(),
          payment_mode: formState.payment_mode || 'PhonePe / UPI',
          transaction_ref: formState.transaction_ref || '',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save installment entry.');
      }

      await onSaved?.();
    } catch (err) {
      setFormError(err.message || 'Network error while saving installment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lms-pay-drawer">
      <div className="lms-pay-drawer-top">
        <h4>
          {isAdmin
            ? 'Record Student Installment Payment'
            : 'Scan PhonePe QR or Transfer via SBI to Pay Semester Fee'}
        </h4>
        <button
          type="button"
          className="lms-close-btn"
          onClick={onClose}
          aria-label="Close drawer"
        >
          ✕
        </button>
      </div>

      {formError && (
        <div className="lms-pay-drawer-error" role="alert">
          {formError}
        </div>
      )}

      <div className="lms-pay-drawer-grid">
        <div className="lms-qr-preview">
          <img src={ProfStefenSureshPhonepeQr} alt="PhonePe QR Scanner" />
          <p>
            <strong>SBI Account:</strong> 32055012211 (IFSC: SBIN0002765)
          </p>
        </div>

        {isAdmin ? (
          <form className="lms-inst-form" onSubmit={handleFormSubmit}>
            <label>
              Semester
              <select
                value={formState.semester_number}
                onChange={(e) => {
                  const nextSem = e.target.value;
                  updateFormState({
                    ...formState,
                    semester_number: nextSem,
                    amount: computeDefaultAmount(nextSem),
                  });
                }}
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Fee Category
              <select
                value={formState.fee_category}
                onChange={(e) =>
                  updateFormState({
                    ...formState,
                    fee_category: e.target.value,
                  })
                }
              >
                <option value="Course Fee">Course Fee</option>
                <option value="Application & Admission Fee">
                  Application &amp; Admission Fee
                </option>
                <option value="Tuition Fee (Monthly)">
                  Tuition Fee (Monthly)
                </option>
                <option value="Graduation & Certificate Fee">
                  Graduation &amp; Certificate Fee
                </option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Amount (Rs.)
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={formState.amount}
                onChange={(e) =>
                  updateFormState({ ...formState, amount: e.target.value })
                }
              />
            </label>

            <label>
              Status
              <select
                value={formState.status}
                onChange={(e) =>
                  updateFormState({ ...formState, status: e.target.value })
                }
              >
                <option value="Paid">Paid</option>
                <option value="Failed">Failed</option>
                <option value="Pending">Pending</option>
              </select>
            </label>

            <label>
              Payment Date
              <input
                type="date"
                required
                value={formState.payment_date}
                onChange={(e) =>
                  updateFormState({
                    ...formState,
                    payment_date: e.target.value,
                  })
                }
              />
            </label>

            <label>
              UPI / UTR Reference
              <input
                type="text"
                placeholder="PhonePe / Bank Ref"
                value={formState.transaction_ref}
                onChange={(e) =>
                  updateFormState({
                    ...formState,
                    transaction_ref: e.target.value,
                  })
                }
              />
            </label>

            <button
              type="submit"
              className="lms-primary-btn"
              disabled={submitting}
            >
              {submitting ? 'Saving Installment...' : 'Save Installment Entry'}
            </button>
          </form>
        ) : (
          <div className="lms-student-pay-note">
            <p>
              Scan the PhonePe QR code or transfer to the SBI account above,
              then share your transaction screenshot/UTR with the CBC office to
              update your installment status.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}