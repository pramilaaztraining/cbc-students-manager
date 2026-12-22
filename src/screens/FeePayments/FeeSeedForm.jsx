/**
 * ============================================================================
 * @file src/screens/FeePayments/FeeSeedForm.jsx
 * @description Admin 4-semester fee plan seed/update form. Displays fee-exempt
 *              status for BTC / free courses; syncs with async schedule updates.
 * ============================================================================
 */

import React, { useEffect, useRef, useState } from 'react';
import { getScheduleBreakdown, isFreeCourse } from './feeUtils';
import './FeeSeedForm.css';

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = CURRENT_YEAR - 10;
const MAX_YEAR = CURRENT_YEAR + 20;
const formatAcademicYear = (startYear) => `${startYear}-${startYear + 1}`;

const parseStartYearFromLabel = (label) => {
  const match = String(label || '').match(/^(\d{4})/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
};

export default function FeeSeedForm({
  student,
  activeCourseLabel,
  courseSchedule = null,
  seedForm,
  setSeedForm,
  seedSemesterPreview = [],
  isPlanInitialized = false,
  onSubmit,
}) {
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [yearPageStart, setYearPageStart] = useState(CURRENT_YEAR - 2);
  const [isFeeEditable, setIsFeeEditable] = useState(false);

  const yearPickerRef = useRef(null);
  const feeInputRef = useRef(null);
  const lastInitializedKeyRef = useRef('');

  const freeCourse = isFreeCourse(activeCourseLabel, courseSchedule);
  const breakdown = getScheduleBreakdown(activeCourseLabel, courseSchedule);
  const ruleTotal = freeCourse ? 0 : breakdown.totalCourseFee;

  useEffect(() => {
    const contextKey = `${student?.id ?? 'none'}::${activeCourseLabel}::${isPlanInitialized}::${ruleTotal}`;
    if (lastInitializedKeyRef.current === contextKey) return;
    lastInitializedKeyRef.current = contextKey;

    setIsFeeEditable(false);
    setSeedForm((prev) => ({
      ...prev,
      total_course_fee: freeCourse
        ? '0'
        : prev?.total_course_fee !== '' &&
            prev?.total_course_fee != null &&
            isPlanInitialized &&
            Number(prev.total_course_fee) > 0
          ? prev.total_course_fee
          : String(ruleTotal),
    }));
  }, [
    student?.id,
    activeCourseLabel,
    isPlanInitialized,
    ruleTotal,
    freeCourse,
    setSeedForm,
  ]);

  useEffect(() => {
    if (!showYearPicker) return undefined;

    const parsedYear = parseStartYearFromLabel(seedForm?.academic_year);
    if (parsedYear !== null) {
      const clampedYear = Math.max(MIN_YEAR, Math.min(MAX_YEAR, parsedYear));
      setYearPageStart(
        Math.max(MIN_YEAR, Math.min(MAX_YEAR - 9, clampedYear - 2))
      );
    }

    const handleClickOutside = (event) => {
      if (
        yearPickerRef.current &&
        !yearPickerRef.current.contains(event.target)
      ) {
        setShowYearPicker(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowYearPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showYearPicker, seedForm?.academic_year]);

  const handleUnlockFeeInput = () => {
    if (!student || freeCourse || isFeeEditable) return;
    setIsFeeEditable(true);
    requestAnimationFrame(() => {
      if (feeInputRef.current) {
        feeInputRef.current.focus();
        feeInputRef.current.select();
      }
    });
  };

  const studentFullName = student
    ? [student.title_prefix, student.first_name, student.last_name]
        .filter(Boolean)
        .join(' ')
    : '';
  const pageEndYear = Math.min(MAX_YEAR, yearPageStart + 9);
  const safePreviewList = Array.isArray(seedSemesterPreview)
    ? seedSemesterPreview
    : [];

  if (freeCourse) {
    return (
      <div className="lms-seed-box">
        <h4>
          {studentFullName
            ? `${studentFullName} (${activeCourseLabel}) — Fee Exempt`
            : `${activeCourseLabel} — Fee Exempt`}
        </h4>
        <div className="lms-seed-rule-line">
          BTC / fee-exempt courses have <strong>no fees (Rs. 0/-)</strong>. No
          semester plan generation is needed.
        </div>
      </div>
    );
  }

  return (
    <form
      className="lms-seed-box"
      onSubmit={(e) => {
        setShowYearPicker(false);
        setIsFeeEditable(false);
        onSubmit(e);
      }}
    >
      <h4>
        {studentFullName
          ? `${isPlanInitialized ? 'Manage' : 'Initialize'} 4-Semester Fee Schedule for ${studentFullName} (${activeCourseLabel})`
          : `4-Semester Fee Schedule (${activeCourseLabel})`}
      </h4>

      <div className="lms-seed-row">
        <div className="lms-year-picker-field" ref={yearPickerRef}>
          <span className="lms-seed-field-label">Academic Year</span>
          <button
            type="button"
            className="lms-year-picker-trigger"
            onClick={() => setShowYearPicker((prev) => !prev)}
            aria-expanded={showYearPicker}
            aria-label="Select Academic Year"
          >
            <span>{seedForm.academic_year}</span>
            <span className="lms-year-picker-icon" aria-hidden="true">
              📅
            </span>
          </button>

          {showYearPicker && (
            <div
              className="lms-year-popover"
              role="dialog"
              aria-label="Choose Academic Year"
            >
              <div className="lms-year-popover-header">
                <button
                  type="button"
                  className="lms-year-nav-btn"
                  disabled={yearPageStart <= MIN_YEAR}
                  onClick={() =>
                    setYearPageStart((prev) => Math.max(MIN_YEAR, prev - 10))
                  }
                  aria-label="Previous academic years"
                >
                  ‹
                </button>
                <strong>
                  {formatAcademicYear(yearPageStart)} to{' '}
                  {formatAcademicYear(pageEndYear)}
                </strong>
                <button
                  type="button"
                  className="lms-year-nav-btn"
                  disabled={yearPageStart + 10 > MAX_YEAR}
                  onClick={() =>
                    setYearPageStart((prev) => Math.min(MAX_YEAR - 9, prev + 10))
                  }
                  aria-label="Next academic years"
                >
                  ›
                </button>
              </div>

              <div className="lms-year-grid">
                {Array.from({ length: 10 }, (_, idx) => yearPageStart + idx)
                  .filter((yr) => yr >= MIN_YEAR && yr <= MAX_YEAR)
                  .map((yr) => {
                    const acadLabel = formatAcademicYear(yr);
                    const isSelected = seedForm.academic_year === acadLabel;
                    const isCurrent = yr === CURRENT_YEAR;
                    return (
                      <button
                        key={yr}
                        type="button"
                        className={`lms-year-cell ${
                          isSelected ? 'selected' : ''
                        } ${isCurrent ? 'current' : ''}`}
                        onClick={() => {
                          setSeedForm({ ...seedForm, academic_year: acadLabel });
                          setShowYearPicker(false);
                        }}
                      >
                        {acadLabel}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        <label>
          <span>
            Total Course Fee (Rs.){' '}
            <em className="lms-seed-lock-hint">
              {isFeeEditable ? '(Editing)' : '(Click to edit)'}
            </em>
          </span>
          <input
            ref={feeInputRef}
            type="number"
            min="0"
            step="1"
            required
            disabled={!student}
            readOnly={!isFeeEditable}
            className={
              isFeeEditable
                ? 'lms-fee-input--editable'
                : 'lms-fee-input--readonly'
            }
            value={seedForm.total_course_fee}
            onClick={handleUnlockFeeInput}
            onChange={(e) => {
              if (isFeeEditable) {
                setSeedForm({ ...seedForm, total_course_fee: e.target.value });
              }
            }}
            title={
              isFeeEditable
                ? 'Enter custom total fee and click Update 4-Semester Plan'
                : 'Auto-calculated from schedule. Click to edit.'
            }
          />
        </label>

        <label>
          Installments / Semester
          <input
            type="number"
            min="1"
            max="12"
            step="1"
            required
            disabled={!student}
            value={seedForm.installments_per_sem}
            onChange={(e) =>
              setSeedForm({ ...seedForm, installments_per_sem: e.target.value })
            }
          />
        </label>

        <button type="submit" className="lms-primary-btn" disabled={!student}>
          {isPlanInitialized
            ? 'Update 4-Semester Plan'
            : 'Generate 4-Semester Plan'}
        </button>
      </div>

      <div className="lms-seed-rule-line">
        Schedule ({activeCourseLabel}): App &amp; Admission Rs.{' '}
        {breakdown.applicationFee.toLocaleString('en-IN')} + Tuition (Rs.{' '}
        {breakdown.monthlyTuitionFee}/mo × {breakdown.monthsCount}m = Rs.{' '}
        {breakdown.totalTuitionFee.toLocaleString('en-IN')}) + Grad/Cert/Memo
        Rs. {breakdown.graduationFee.toLocaleString('en-IN')} ={' '}
        <strong>Rs. {ruleTotal.toLocaleString('en-IN')}/-</strong>
      </div>

      <div className="lms-seed-split-preview">
        <span>Semester-wise split:</span>
        {safePreviewList.map((item) => (
          <span key={item.semester_number} className="lms-seed-split-chip">
            Sem {item.semester_number}:{' '}
            <strong>
              Rs. {Number(item.amount || 0).toLocaleString('en-IN')}/-
            </strong>
          </span>
        ))}
      </div>
    </form>
  );
}