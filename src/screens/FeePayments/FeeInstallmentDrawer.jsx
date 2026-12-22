/**
 * ============================================================================
 * @file src/screens/FeePayments/FeeInstallmentDrawer.jsx
 * @description Payment drawer for Non-BTC courses; blocks installment entry
 *              when BTC / fee-exempt.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';
import {
  getInstallmentsPerSemester,
  getSemestersForSchedule,
  isFreeCourse,
  splitTotalAcrossSemesters,
} from './feeUtils';
import { apiFetch } from '../../utils/api';
import './FeeInstallmentDrawer.css';

const getTodayIsoDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function FeeInstallmentDrawer({
  isAdmin = false,
  currentUser = null,
  student = null,
  course = '',
  schedule = null,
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
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const runApiFetch = useCallback(
    (url, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(url, options);
      }
      return apiFetch(url, options);
    },
    [authorizedApiFetch]
  );

  const activeCourse = student?.course || course || '';
  const freeCourse = isFreeCourse(activeCourse, schedule);

  const semesters = getSemestersForSchedule(
    schedule,
    Object.values(semesterFeeMap || {})
  );
  const installmentsPerSem = Math.max(
    1,
    getInstallmentsPerSemester(schedule, feePlan, activeCourse)
  );

  const computeDefaultAmount = useCallback(
    (semNum) => {
      if (freeCourse) return '';
      if (typeof getSuggestedInstallmentAmount === 'function') {
        return getSuggestedInstallmentAmount(semNum);
      }
      if (Number(suggestedAmount) > 0) {
        return Number(suggestedAmount);
      }
      const idx = Math.max(
        0,
        Math.min(semesters.length - 1, Number(semNum) - 1)
      );
      const splits = splitTotalAcrossSemesters(
        Number(feePlan?.total_fee) || 0,
        semesters.length
      );
      return splits[idx] || '';
    },
    [
      freeCourse,
      getSuggestedInstallmentAmount,
      suggestedAmount,
      feePlan?.total_fee,
      semesters.length,
    ]
  );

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
    setFormError('');
    if (externalForm) return;
    setLocalForm((prev) => ({
      ...prev,
      semester_number: String(defaultSemester || 1),
      amount: computeDefaultAmount(defaultSemester || 1),
    }));
  }, [externalForm, defaultSemester, computeDefaultAmount]);

  const formState = externalForm || localForm;
  const updateFormState = externalSetForm || setLocalForm;

  const resolveOrSeedSemesterFeeId = async (studentId, semNum) => {
    const existingRow = semesterFeeMap?.[semNum];
    if (existingRow?.id) {
      return Number(existingRow.id);
    }

    const parsedTotalFee = Number(feePlan?.total_fee);
    const seedPayload = {
      student_id: studentId,
      installments_per_sem: installmentsPerSem,
    };

    if (feePlan?.academic_year) {
      seedPayload.academic_year = feePlan.academic_year;
    }

    if (Number.isFinite(parsedTotalFee) && parsedTotalFee > 0) {
      seedPayload.total_course_fee = parsedTotalFee;
    }

    await runApiFetch('/api/fees/seed-4-semesters', {
      method: 'POST',
      body: JSON.stringify(seedPayload),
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

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (freeCourse) {
      setFormError('BTC / fee-exempt courses do not require installment entries.');
      return;
    }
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
          transaction_ref: String(formState.transaction_ref || '').trim(),
          recorded_by:
            currentUser?.full_name || currentUser?.email || 'Admin',
        }),
      });

      await onSaved?.();
    } catch (err) {
      if (isMountedRef.current) {
        setFormError(err?.message || 'Error while saving installment entry.');
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="lms-pay-drawer">
      <div className="lms-pay-drawer-top">
        <h4>
          {freeCourse
            ? 'Fee-Exempt Course (No Fees Applicable)'
            : isAdmin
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

      {freeCourse ? (
        <div className="lms-student-pay-note">
          <p>
            <strong>{activeCourse || 'BTC'}</strong> has no admission, tuition,
            or installment fees. Installment recording is disabled.
          </p>
        </div>
      ) : (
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
                  {semesters.map((s) => (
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
                  step="1"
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
      )}
    </div>
  );
}