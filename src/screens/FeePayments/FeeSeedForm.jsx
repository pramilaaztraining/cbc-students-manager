/**
 * @file src/screens/FeePayments/FeeSeedForm.jsx
 * @description Admin 4-semester fee plan seed/update form with academic year picker.
 *              Defaults Total Course Fee to the CBC Rule total as readOnly, and
 *              unlocks editing when clicked so the admin can override and save.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
    APPLICATION_ADMISSION_FEE,
    COURSE_MONTHS,
    MONTHLY_TUITION_FEE,
    getDefaultTotalFeeForCourse,
    getGraduationCertFeeByCourse,
} from './feeStructure';
import './FeeSeedForm.css';

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = CURRENT_YEAR - 10;
const MAX_YEAR = CURRENT_YEAR + 20;
const formatAcademicYear = (startYear) => `${startYear}-${startYear + 1}`;

export default function FeeSeedForm({
    student,
    activeCourseLabel,
    seedForm,
    setSeedForm,
    seedSemesterPreview,
    isPlanInitialized = false,
    onSubmit,
}) {
    const [showYearPicker, setShowYearPicker] = useState(false);
    const [yearPageStart, setYearPageStart] = useState(CURRENT_YEAR - 2);
    const [isFeeEditable, setIsFeeEditable] = useState(false);

    const yearPickerRef = useRef(null);
    const feeInputRef = useRef(null);

    const cbcRuleTotal = getDefaultTotalFeeForCourse(activeCourseLabel);

    // Always display the CBC Rule total as readOnly when student or course changes
    useEffect(() => {
        setIsFeeEditable(false);
        setSeedForm((prev) => ({
            ...prev,
            total_course_fee: String(cbcRuleTotal),
        }));
    }, [student?.id, activeCourseLabel, cbcRuleTotal, setSeedForm]);

    useEffect(() => {
        if (!showYearPicker) return undefined;

        const handleClickOutside = (event) => {
            if (yearPickerRef.current && !yearPickerRef.current.contains(event.target)) {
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
    }, [showYearPicker]);

    const handleUnlockFeeInput = () => {
        if (!student || isFeeEditable) return;
        setIsFeeEditable(true);
        requestAnimationFrame(() => {
            if (feeInputRef.current) {
                feeInputRef.current.focus();
                feeInputRef.current.select();
            }
        });
    };

    const studentFullName = student
        ? [student.title_prefix, student.first_name, student.last_name].filter(Boolean).join(' ')
        : '';
    const pageEndYear = Math.min(MAX_YEAR, yearPageStart + 9);
    const certFee = getGraduationCertFeeByCourse(activeCourseLabel);
    const tuitionTotal = MONTHLY_TUITION_FEE * COURSE_MONTHS;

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
                        <div className="lms-year-popover" role="dialog" aria-label="Choose Academic Year">
                            <div className="lms-year-popover-header">
                                <button
                                    type="button"
                                    className="lms-year-nav-btn"
                                    disabled={yearPageStart <= MIN_YEAR}
                                    onClick={() => setYearPageStart((prev) => Math.max(MIN_YEAR, prev - 10))}
                                    aria-label="Previous academic years"
                                >
                                    ‹
                                </button>
                                <strong>
                                    {formatAcademicYear(yearPageStart)} to {formatAcademicYear(pageEndYear)}
                                </strong>
                                <button
                                    type="button"
                                    className="lms-year-nav-btn"
                                    disabled={yearPageStart + 10 > MAX_YEAR}
                                    onClick={() => setYearPageStart((prev) => Math.min(MAX_YEAR - 9, prev + 10))}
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
                                                className={`lms-year-cell ${isSelected ? 'selected' : ''} ${isCurrent ? 'current' : ''
                                                    }`}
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
                        min="1"
                        required
                        disabled={!student}
                        readOnly={!isFeeEditable}
                        className={isFeeEditable ? 'lms-fee-input--editable' : 'lms-fee-input--readonly'}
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
                                : 'Auto-calculated from CBC Rule. Click to edit.'
                        }
                    />
                </label>

                <label>
                    Installments / Semester
                    <input
                        type="number"
                        min="1"
                        max="12"
                        required
                        disabled={!student}
                        value={seedForm.installments_per_sem}
                        onChange={(e) => setSeedForm({ ...seedForm, installments_per_sem: e.target.value })}
                    />
                </label>

                <button type="submit" className="lms-primary-btn" disabled={!student}>
                    {isPlanInitialized ? 'Update 4-Semester Plan' : 'Generate 4-Semester Plan'}
                </button>
            </div>

            <div className="lms-seed-rule-line">
                CBC Rule ({activeCourseLabel}): App &amp; Admission Rs.{' '}
                {APPLICATION_ADMISSION_FEE.toLocaleString('en-IN')} + Tuition (Rs.{' '}
                {MONTHLY_TUITION_FEE}/mo × {COURSE_MONTHS}m = Rs. {tuitionTotal.toLocaleString('en-IN')}
                ) + Grad/Cert/Memo Rs. {certFee.toLocaleString('en-IN')} ={' '}
                <strong>Rs. {cbcRuleTotal.toLocaleString('en-IN')}/-</strong>
            </div>

            <div className="lms-seed-split-preview">
                <span>Semester-wise split:</span>
                {seedSemesterPreview.map((item) => (
                    <span key={item.semester_number} className="lms-seed-split-chip">
                        Sem {item.semester_number}:{' '}
                        <strong>Rs. {item.amount.toLocaleString('en-IN')}/-</strong>
                    </span>
                ))}
            </div>
        </form>
    );
}