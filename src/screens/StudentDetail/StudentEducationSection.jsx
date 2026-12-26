/**
 * ============================================================================
 * @file StudentEducationSection.jsx
 * @description Student educational qualification table (Qualification dropdown
 *              and interactive Year Calendar picker with memoized year parsing)
 *              plus the referral source field ("How did you know about Christ
 *              Bible College?") for the student registration workflow. Clears
 *              qualification validation errors immediately when edited.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useDismissablePopover } from '../../hooks/useDismissablePopover';
import './StudentEducationSection.css';

// Default 4 blank qualification rows displayed on a new student form
export const DEFAULT_QUALIFICATION_ROWS = [
  { degree: '', institution: '', year: '' },
  { degree: '', institution: '', year: '' },
  { degree: '', institution: '', year: '' },
  { degree: '', institution: '', year: '' },
];

// Standardized qualification options for the Degree / Qualification dropdown
export const QUALIFICATION_OPTIONS = [
  { value: '10th (SSC)', label: '10th (SSC)' },
  { value: '12th (Intermediate / +2)', label: '12th (Intermediate / +2)' },
  { value: 'Diploma', label: 'Diploma' },
  {
    value: 'Degree (Graduate)',
    label: 'Degree (B.A. / B.Com / B.Sc / B.Tech / Graduate)',
  },
  {
    value: 'Post Graduation',
    label: 'Post Graduation (M.A. / M.Com / M.Sc / M.Tech / MBA)',
  },
  { value: 'B.Th / Theology Diploma', label: 'B.Th / Theology Diploma' },
  { value: 'M.Div / M.Min / M.Th', label: 'M.Div / M.Min / M.Th' },
  { value: 'Ph.D / Doctorate', label: 'Ph.D / Doctorate' },
  { value: 'Other', label: 'Other' },
];

// Earliest selectable passing year for the calendar picker and validator.
export const MIN_PASSING_YEAR = 1950;

function getDecadeStart(year, fallbackYear) {
  return Math.floor((year || fallbackYear) / 10) * 10;
}

function parseQualificationsInput(rawQualifications) {
  if (typeof rawQualifications === 'string') {
    try {
      const parsed = JSON.parse(rawQualifications);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(rawQualifications) ? rawQualifications : [];
}

/**
 * Normalizes student qualification records (array or JSON string from PostgreSQL)
 * into at least `minRows` editable rows for the form UI.
 */
export function normalizeQualifications(
  rawQualifications,
  minRows = DEFAULT_QUALIFICATION_ROWS.length
) {
  const list = parseQualificationsInput(rawQualifications);
  const padded = [...list];

  while (padded.length < minRows) {
    padded.push({ degree: '', institution: '', year: '' });
  }

  return padded.map((item) => ({
    degree: item?.degree ?? '',
    institution: item?.institution ?? '',
    year: item?.year ?? '',
  }));
}

/**
 * Validates student qualification rows and returns both a summary
 * `errors.qualifications` message and per-row `rowErrors` for highlighting
 * the exact missing Qualification or Year cell.
 */
export function validateEducationDetails(
  data,
  { requireAtLeastOne = false, minYear = MIN_PASSING_YEAR } = {}
) {
  const errors = {};
  const rowErrors = {};
  const rawList = parseQualificationsInput(data?.qualifications);
  const rows = normalizeQualifications(
    rawList,
    Math.max(DEFAULT_QUALIFICATION_ROWS.length, rawList.length)
  );
  const currentYear = new Date().getFullYear();

  let completedCount = 0;

  rows.forEach((row, index) => {
    const degree = String(row.degree || '').trim();
    const year = String(row.year || '').trim();

    if (!degree && !year) return;

    const degreeMissing = !degree;
    const yearMissing = !year;
    const yearNum = Number(year);
    const yearInvalid =
      !yearMissing &&
      (!/^(19|20)\d{2}$/.test(year) || yearNum < minYear || yearNum > currentYear);

    if (degreeMissing || yearMissing || yearInvalid) {
      const message =
        degreeMissing || yearMissing
          ? `Row ${index + 1}: Please select both Qualification and Year (or clear the row).`
          : `Row ${index + 1}: Select a valid 4-digit Year between ${minYear} and ${currentYear}.`;

      rowErrors[index] = {
        degree: degreeMissing,
        year: yearMissing || yearInvalid,
        message,
      };

      if (!errors.qualifications) {
        errors.qualifications = message;
      }
      return;
    }

    completedCount += 1;
  });

  if (requireAtLeastOne && completedCount === 0 && !errors.qualifications) {
    errors.qualifications =
      'Please enter at least one Educational Qualification (Qualification and Year).';
  }

  if (Object.keys(rowErrors).length > 0) {
    errors.qualificationRowErrors = rowErrors;
  }

  return errors;
}

function YearCalendarPicker({
  value,
  onChange,
  ariaLabel,
  disabled = false,
  hasError = false,
  minYear = MIN_PASSING_YEAR,
}) {
  const currentYear = new Date().getFullYear();

  const parsedSelected = useMemo(
    () => (/^\d{4}$/.test(String(value || '').trim()) ? Number(value) : null),
    [value]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [decadeStart, setDecadeStart] = useState(() =>
    getDecadeStart(parsedSelected, currentYear)
  );
  const pickerRef = useRef(null);

  useEffect(() => {
    if (isOpen && !disabled) {
      setDecadeStart(getDecadeStart(parsedSelected, currentYear));
    }
  }, [isOpen, disabled, parsedSelected, currentYear]);

  const closePicker = useCallback(() => {
    setIsOpen(false);
  }, []);

  useDismissablePopover(isOpen && !disabled, closePicker, pickerRef);

  const yearsGrid = Array.from({ length: 12 }, (_, idx) => decadeStart - 1 + idx);

  const handleSelectYear = (yearValue) => {
    onChange(String(yearValue));
    setIsOpen(false);
  };

  return (
    <div className="sfs-edu-year-picker" ref={pickerRef}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-invalid={hasError || undefined}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`sfs-edu-year-trigger ${parsedSelected ? 'has-value' : ''} ${
          hasError ? 'is-cell-error' : ''
        }`}
      >
        <span>{parsedSelected || 'YYYY'}</span>
        <span className="sfs-edu-year-icon" aria-hidden="true">
          📅
        </span>
      </button>

      {isOpen && !disabled && (
        <div
          className="sfs-edu-year-popover"
          role="dialog"
          aria-label="Select Year of Passing"
        >
          <div className="sfs-edu-year-popover-header">
            <button
              type="button"
              className="sfs-edu-year-nav-btn"
              disabled={decadeStart - 10 < minYear}
              onClick={() => setDecadeStart((d) => Math.max(minYear, d - 10))}
              title="Previous Decade"
            >
              ‹
            </button>
            <span className="sfs-edu-year-range">
              {decadeStart} – {Math.min(decadeStart + 9, currentYear)}
            </span>
            <button
              type="button"
              className="sfs-edu-year-nav-btn"
              disabled={decadeStart + 10 > currentYear}
              onClick={() => setDecadeStart((d) => d + 10)}
              title="Next Decade"
            >
              ›
            </button>
          </div>

          <div className="sfs-edu-year-grid">
            {yearsGrid.map((yr) => {
              const isOutOfBounds = yr < minYear || yr > currentYear;
              const isOutsideDecade = yr < decadeStart || yr > decadeStart + 9;
              const isSelected = parsedSelected === yr;

              return (
                <button
                  key={yr}
                  type="button"
                  disabled={isOutOfBounds}
                  onClick={() => handleSelectYear(yr)}
                  className={`sfs-edu-year-cell ${isSelected ? 'is-selected' : ''} ${
                    isOutsideDecade ? 'is-muted' : ''
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>

          <div className="sfs-edu-year-popover-footer">
            <button
              type="button"
              className="sfs-edu-year-footer-btn"
              onClick={() => handleSelectYear(currentYear)}
            >
              This Year ({currentYear})
            </button>
            {parsedSelected && (
              <button
                type="button"
                className="sfs-edu-year-footer-btn is-clear"
                onClick={() => {
                  onChange('');
                  setIsOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentEducationSection({
  sectionNumber = '5',
  formData,
  setFormData,
  errors = {},
  isExtendedCourse = false,
  isReadOnly = false,
  qualificationOptions = QUALIFICATION_OPTIONS,
  minRows = DEFAULT_QUALIFICATION_ROWS.length,
  onClearError,
}) {
  const rawList = parseQualificationsInput(formData?.qualifications);
  const qualifications = normalizeQualifications(
    rawList,
    Math.max(minRows, rawList.length)
  );
  const resolvedOptions = Array.isArray(qualificationOptions)
    ? qualificationOptions
    : QUALIFICATION_OPTIONS;

  // Compute fallback row errors even if caller only passed `errors.qualifications`
  const rowErrors = useMemo(() => {
    if (errors?.qualificationRowErrors && typeof errors.qualificationRowErrors === 'object') {
      return errors.qualificationRowErrors;
    }
    if (!errors?.qualifications) return {};
    const computed = validateEducationDetails(
      { qualifications },
      { requireAtLeastOne: false }
    );
    return computed.qualificationRowErrors || {};
  }, [errors?.qualificationRowErrors, errors?.qualifications, qualifications]);

  const clearQualificationsError = () => {
    if (typeof onClearError === 'function') {
      onClearError('qualifications');
      onClearError('qualificationRowErrors');
    }
  };

  const handleRowChange = (rowIndex, field, value) => {
    if (isReadOnly) return;
    clearQualificationsError();
    setFormData((prev) => {
      const prevList = parseQualificationsInput(prev?.qualifications);
      const base = normalizeQualifications(prevList, Math.max(minRows, prevList.length));
      const updated = base.map((row, idx) =>
        idx === rowIndex ? { ...row, [field]: value } : row
      );
      return { ...prev, qualifications: updated };
    });
  };

  const handleAddRow = () => {
    if (isReadOnly) return;
    clearQualificationsError();
    setFormData((prev) => {
      const prevList = parseQualificationsInput(prev?.qualifications);
      const base = normalizeQualifications(prevList, Math.max(minRows, prevList.length));
      return {
        ...prev,
        qualifications: [...base, { degree: '', institution: '', year: '' }],
      };
    });
  };

  const handleRemoveRow = (rowIndex) => {
    if (isReadOnly) return;
    clearQualificationsError();
    setFormData((prev) => {
      const prevList = parseQualificationsInput(prev?.qualifications);
      const base = normalizeQualifications(prevList, Math.max(minRows, prevList.length));
      if (base.length <= minRows) return prev;
      return {
        ...prev,
        qualifications: base.filter((_, idx) => idx !== rowIndex),
      };
    });
  };

  const handleReferralChange = (e) => {
    if (isReadOnly) return;
    setFormData((prev) => ({
      ...prev,
      how_did_you_know_cbc: e.target.value,
    }));
  };

  return (
    <section className="sfs-category-card">
      <div className="sfs-category-header">
        <h3 className="sfs-category-title">
          {sectionNumber}. Educational Qualification &amp; College Reference
        </h3>
        <span className="sfs-category-hint">
          {isExtendedCourse
            ? 'Academic history (at least 1 qualification required) & referral source'
            : 'Academic qualifications & how you learned about Christ Bible College'}
        </span>
      </div>

      <div className="sfs-edu-block">
        <div className="sfs-edu-label-row">
          <label className="sfs-label">
            Your Qualification {isExtendedCourse && <span className="sfs-req">*</span>}
          </label>
          <button
            type="button"
            disabled={isReadOnly}
            onClick={handleAddRow}
            className="sfs-edu-add-btn"
          >
            + Add Row
          </button>
        </div>

        <div
          className={`sfs-edu-table-wrap ${
            errors.qualifications ? 'sfs-input-error' : ''
          }`}
        >
          <table className="sfs-edu-table">
            <thead>
              <tr>
                <th className="col-sno">S. No</th>
                <th className="col-degree">Degree / Qualification</th>
                <th className="col-year">Year</th>
                {qualifications.length > minRows && <th className="col-act">Action</th>}
              </tr>
            </thead>
            <tbody>
              {qualifications.map((row, index) => {
                const currentDegree = String(row.degree || '').trim();
                const hasLegacyCustomValue =
                  currentDegree !== '' &&
                  !resolvedOptions.some((opt) => opt.value === currentDegree);
                const rowErr = rowErrors[index] || null;
                const degreeError = Boolean(rowErr?.degree);
                const yearError = Boolean(rowErr?.year);

                return (
                  <tr
                    key={index}
                    className={rowErr ? 'sfs-edu-row-error' : ''}
                  >
                    <td className="sfs-edu-sno">{index + 1}</td>

                    <td className={degreeError ? 'sfs-edu-cell-error-wrap' : ''}>
                      <select
                        disabled={isReadOnly}
                        aria-label={`Qualification Row ${index + 1}`}
                        aria-invalid={degreeError || undefined}
                        value={currentDegree}
                        onChange={(e) =>
                          handleRowChange(index, 'degree', e.target.value)
                        }
                        className={`sfs-edu-cell-select ${
                          degreeError ? 'is-cell-error' : ''
                        }`}
                      >
                        <option value="">
                          Select Qualification (10th, 12th, Degree, PG)...
                        </option>
                        {hasLegacyCustomValue && (
                          <option value={currentDegree}>{currentDegree}</option>
                        )}
                        {resolvedOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td
                      className={`sfs-edu-year-cell-wrap ${
                        yearError ? 'sfs-edu-cell-error-wrap' : ''
                      }`}
                    >
                      <YearCalendarPicker
                        disabled={isReadOnly}
                        ariaLabel={`Passing Year Row ${index + 1}`}
                        hasError={yearError}
                        value={row.year}
                        onChange={(selectedYear) =>
                          handleRowChange(index, 'year', selectedYear)
                        }
                      />
                    </td>

                    {qualifications.length > minRows && (
                      <td className="sfs-edu-act-cell">
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => handleRemoveRow(index)}
                          className="sfs-edu-remove-btn"
                          title="Remove row"
                        >
                          &times;
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {errors.qualifications && (
          <span className="sfs-error-text">{errors.qualifications}</span>
        )}
      </div>

      <div className="sfs-field sfs-edu-referral-field">
        <label className="sfs-label">
          How did you know about Christ Bible College?
        </label>
        <textarea
          name="how_did_you_know_cbc"
          rows={2}
          readOnly={isReadOnly}
          value={formData.how_did_you_know_cbc || ''}
          onChange={handleReferralChange}
          placeholder="e.g., Through Pastor, Church announcement, Alumni, Friends, Website, Social Media..."
          className={`sfs-input sfs-textarea ${isReadOnly ? 'sfs-input-readonly' : ''}`}
        />
      </div>
    </section>
  );
}