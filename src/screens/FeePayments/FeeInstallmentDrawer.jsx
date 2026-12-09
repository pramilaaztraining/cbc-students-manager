/**
 * ============================================================================
 * @file src/screens/FeePayments/FeeInstallmentDrawer.jsx
 * @description Payment drawer displaying PhonePe QR / SBI transfer details and
 *              the Staff (Admin / Faculty) installment entry form with
 *              authenticated PostgreSQL persistence:
 *              - Automatically seeds the student's 4-semester plan via
 *                `POST /api/fees/seed-4-semesters` if not yet initialized.
 *              - Records the installment via `POST /api/fees/installment` using
 *                the resolved `semester_fee_id` and active Bearer token.
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';
import {
  DEFAULT_INSTALLMENTS_PER_SEMESTER,
  SEMESTERS,
  splitTotalAcrossFourSemesters,
} from './feeStructure';
import { apiFetch } from '../../utils/api';
import './FeeInstallmentDrawer.css';

/**
 * Returns today's local date formatted as `YYYY-MM-DD`.
 *
 * @returns {string} ISO calendar date string
 */
const getTodayIsoDate = () => new Date().toISOString().slice(0, 10);

export default function FeeInstallmentDrawer({
  isAdmin = false,
  currentUser = null,
  student = null,
  course = '',
  defaultSemester = 1,
  suggestedAmount = 0,
  feePlan = null,
  semesterFeeMap = {},
  authorizedApiFetch = null,
  installmentForm: externalForm,
  setInstallmentForm: externalSetForm,
  getSuggestedInstallmentAmount,
  onSubmit: externalOnSubmit,
  onSaved,
  onClose,
}) {
  // Use authenticated fetch wrapper from App.js so Bearer JWT is always attached
  const runApiFetch = (url, options = {}) => {
    if (typeof authorizedApiFetch === 'function') {
      return authorizedApiFetch(url, options);
    }
    return apiFetch(url, options);
  };

  /**
   * Calculates the default installment amount for a chosen semester number.
   *
   * @param {number|string} semNum - Semester index (1..4)
   * @returns {number|string} Default numeric amount or empty string
   */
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

  // Keep local form synchronized when defaultSemester or suggestedAmount changes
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

  /**
   * Resolves the `student_semester_fees.id` row for the selected student and
   * semester, auto-seeding the 4-semester schedule if it does not exist yet.
   *
   * @param {number} studentId - Target student ID
   * @param {number} semNum - Target semester number (1..4)
   * @returns {Promise<number>} Valid `semester_fee_id`
   */
  const resolveOrSeedSemesterFeeId = async (studentId, semNum) => {
    const existingRow = semesterFeeMap?.[semNum];
    if (existingRow?.id) {
      return Number(existingRow.id);
    }

    // Seed the 4-semester fee plan in PostgreSQL if not yet created for this student
    await runApiFetch('/api/fees/seed-4-semesters', {
      method: 'POST',
      body: JSON.stringify({
        student_id: studentId,
        academic_year: feePlan?.academic_year || '2026-27',
        total_course_fee: Number(feePlan?.total_fee) || undefined,
        installments_per_sem:
          Number(feePlan?.installments_per_semester) ||
          DEFAULT_INSTALLMENTS_PER_SEMESTER,
      }),
    });

    const refreshed = await runApiFetch(
      `/api/fees?studentId=${encodeURIComponent(studentId)}`
    );
    const records = Array.isArray(refreshed?.records) ? refreshed.records : [];
    const matched = records.find(
      (rec) => Number(rec.semester_number) === Number(semNum)
    );

    if (!matched?.id) {
      throw new Error(
        `Unable to initialize Semester ${semNum} fee plan for this student.`
      );
    }

    return Number(matched.id);
  };

  /**
   * Validates and submits the installment payment record to `POST /api/fees/installment`.
   *
   * @param {React.FormEvent} e - Form submit event
   */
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

    const semNum = Number(formState.semester_number) || 1;

    setSubmitting(true);
    setFormError('');

    try {
      const semesterFeeId = await resolveOrSeedSemesterFeeId(student.id, semNum);

      await runApiFetch('/api/fees/installment', {
        method: 'POST',
        body: JSON.stringify({
          semester_fee_id: semesterFeeId,
          student_id: student.id,
          course: student.course || course,
          semester_number: semNum,
          fee_category: formState.fee_category || 'Course Fee',
          amount: numericAmount,
          status: formState.status || 'Paid',
          payment_date: formState.payment_date || getTodayIsoDate(),
          payment_mode: formState.payment_mode || 'PhonePe / UPI',
          transaction_ref: formState.transaction_ref || '',
          recorded_by:
            currentUser?.full_name || currentUser?.email || 'Admin',
        }),
      });

      await onSaved?.();
    } catch (err) {
      setFormError(err.message || 'Error while saving installment entry.');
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