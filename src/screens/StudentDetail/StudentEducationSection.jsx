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

import React, { useState, useEffect, useMemo, useRef } from 'react';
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

// Computes the starting year of a 10-year decade block
function getDecadeStart(year, fallbackYear) {
  return Math.floor((year || fallbackYear) / 10) * 10;
}

/**
 * Normalizes student qualification records (array or JSON string from PostgreSQL)
 * into at least `minRows` editable rows for the form UI.
 */
export function normalizeQualifications(
  rawQualifications,
  minRows = DEFAULT_QUALIFICATION_ROWS.length
) {
  let parsed = rawQualifications;

  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = [];
    }
  }

  const list = Array.isArray(parsed) ? parsed : [];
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
 * Validates student qualification rows and enforces at least one complete
 * qualification entry when `requireAtLeastOne` is true (e.g., non-BTC courses).
 */
export function validateEducationDetails(
  data,
  { requireAtLeastOne = false, minYear = MIN_PASSING_YEAR } = {}
) {
  const errors = {};
  const rows = normalizeQualifications(data.qualifications);
  const currentYear = new Date().getFullYear();

  let completedCount = 0;

  rows.forEach((row, index) => {
    const degree = String(row.degree || '').trim();
    const year = String(row.year || '').trim();

    const hasAnyValue = Boolean(degree || year);
    if (!hasAnyValue) return;

    if (!degree || !year) {
      errors.qualifications = `Row ${index + 1}: Please select both Qualification and Year (or clear the row).`;
      return;
    }

    const yearNum = Number(year);
    if (!/^(19|20)\d{2}$/.test(year) || yearNum < minYear || yearNum > currentYear) {
      errors.qualifications = `Row ${index + 1}: Select a valid 4-digit Year between ${minYear} and ${currentYear}.`;
      return;
    }

    completedCount += 1;
  });

  if (requireAtLeastOne && completedCount === 0 && !errors.qualifications) {
    errors.qualifications =
      'Please enter at least one Educational Qualification (Qualification and Year).';
  }

  return errors;
}

/**
 * Interactive Decade-Based Calendar Year Picker.
 * Renders a button trigger inside the table cell and opens a 12-year calendar
 * grid popover with previous/next decade controls, current-year shortcut, and clear.
 */
function YearCalendarPicker({
  value,
  onChange,
  ariaLabel,
  minYear = MIN_PASSING_YEAR,
}) {
  const currentYear = new Date().getFullYear();

  // Memoize parsed year so reopening/re-rendering the popover stays lightweight.
  const parsedSelected = useMemo(
    () => (/^\d{4}$/.test(String(value || '').trim()) ? Number(value) : null),
    [value]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [decadeStart, setDecadeStart] = useState(() =>
    getDecadeStart(parsedSelected, currentYear)
  );
  const pickerRef = useRef(null);

  // Align the visible decade grid with the currently selected year whenever opened
  useEffect(() => {
    if (isOpen) {
      setDecadeStart(getDecadeStart(parsedSelected, currentYear));
    }
  }, [isOpen, parsedSelected, currentYear]);

  // Close the calendar popover on outside clicks or Escape key
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const yearsGrid = Array.from({ length: 12 }, (_, idx) => decadeStart - 1 + idx);

  const handleSelectYear = (yearValue) => {
    onChange(String(yearValue));
    setIsOpen(false);
  };

  return (
    <div className="sfs-edu-year-picker" ref={pickerRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`sfs-edu-year-trigger ${parsedSelected ? 'has-value' : ''}`}
      >
        <span>{parsedSelected || 'YYYY'}</span>
        <span className="sfs-edu-year-icon" aria-hidden="true">
          📅
        </span>
      </button>

      {isOpen && (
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
                  className={`sfs-edu-year-cell ${isSelected ? 'is-selected' : ''} ${isOutsideDecade ? 'is-muted' : ''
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
  qualificationOptions = QUALIFICATION_OPTIONS,
  minRows = DEFAULT_QUALIFICATION_ROWS.length,
  onClearError,
}) {
  const qualifications = normalizeQualifications(formData.qualifications, minRows);
  const resolvedOptions = Array.isArray(qualificationOptions)
    ? qualificationOptions
    : QUALIFICATION_OPTIONS;

  // Clears any existing qualifications validation error when rows change
  const clearQualificationsError = () => {
    if (typeof onClearError === 'function') {
      onClearError('qualifications');
    }
  };

  // Updates a single field (`degree` or `year`) on a qualification row
  const handleRowChange = (rowIndex, field, value) => {
    clearQualificationsError();
    const updated = qualifications.map((row, idx) =>
      idx === rowIndex ? { ...row, [field]: value } : row
    );

    setFormData((prev) => ({
      ...prev,
      qualifications: updated,
    }));
  };

  // Appends a new blank qualification row
  const handleAddRow = () => {
    clearQualificationsError();
    setFormData((prev) => ({
      ...prev,
      qualifications: [...qualifications, { degree: '', institution: '', year: '' }],
    }));
  };

  // Removes an extra qualification row beyond the initial `minRows` rows
  const handleRemoveRow = (rowIndex) => {
    if (qualifications.length <= minRows) return;
    clearQualificationsError();
    const updated = qualifications.filter((_, idx) => idx !== rowIndex);
    setFormData((prev) => ({
      ...prev,
      qualifications: updated,
    }));
  };

  // Updates how the applicant learned about Christ Bible College
  const handleReferralChange = (e) => {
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
            onClick={handleAddRow}
            className="sfs-edu-add-btn"
          >
            + Add Row
          </button>
        </div>

        <div
          className={`sfs-edu-table-wrap ${errors.qualifications ? 'sfs-input-error' : ''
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

                return (
                  <tr key={index}>
                    <td className="sfs-edu-sno">{index + 1}</td>

                    <td>
                      <select
                        aria-label={`Qualification Row ${index + 1}`}
                        value={currentDegree}
                        onChange={(e) =>
                          handleRowChange(index, 'degree', e.target.value)
                        }
                        className="sfs-edu-cell-select"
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

                    <td className="sfs-edu-year-cell-wrap">
                      <YearCalendarPicker
                        ariaLabel={`Passing Year Row ${index + 1}`}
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
          value={formData.how_did_you_know_cbc || ''}
          onChange={handleReferralChange}
          placeholder="e.g., Through Pastor, Church announcement, Alumni, Friends, Website, Social Media..."
          className="sfs-input sfs-textarea"
        />
      </div>
    </section>
  );
}