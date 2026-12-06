/**
 * ============================================================================
 * @file StudentEducationSection.jsx
 * @description Student educational qualification table (Degree, Institution,
 *              Year) and referral field ("How did you know about Christ Bible
 *              College?") for the student registration and admission workflow.
 * ============================================================================
 */

import React from 'react';
import './StudentEducationSection.css';

// Default 4 blank qualification rows displayed on a new student form
export const DEFAULT_QUALIFICATION_ROWS = [
  { degree: '', institution: '', year: '' },
  { degree: '', institution: '', year: '' },
  { degree: '', institution: '', year: '' },
  { degree: '', institution: '', year: '' },
];

/**
 * Normalizes student qualification records (array or JSON string from PostgreSQL)
 * into at least 4 editable rows for the form UI.
 */
export function normalizeQualifications(rawQualifications) {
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

  while (padded.length < 4) {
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
export function validateEducationDetails(data, { requireAtLeastOne = false } = {}) {
  const errors = {};
  const rows = normalizeQualifications(data.qualifications);

  let completedCount = 0;

  rows.forEach((row, index) => {
    const degree = String(row.degree || '').trim();
    const institution = String(row.institution || '').trim();
    const year = String(row.year || '').trim();

    const hasAnyValue = Boolean(degree || institution || year);
    if (!hasAnyValue) return;

    if (!degree || !institution || !year) {
      errors.qualifications = `Row ${index + 1}: Please fill in Degree, Institution, and Year (or clear the row).`;
      return;
    }

    if (!/^(19|20)\d{2}$/.test(year)) {
      errors.qualifications = `Row ${index + 1}: Enter a valid 4-digit Year (e.g., 2022).`;
      return;
    }

    completedCount += 1;
  });

  if (requireAtLeastOne && completedCount === 0 && !errors.qualifications) {
    errors.qualifications =
      'Please enter at least one Educational Qualification (Degree, Institution, and Year).';
  }

  return errors;
}

export default function StudentEducationSection({
  sectionNumber = '5',
  formData,
  setFormData,
  errors = {},
  isExtendedCourse = false,
}) {
  const qualifications = normalizeQualifications(formData.qualifications);

  const handleRowChange = (rowIndex, field, value) => {
    const updated = qualifications.map((row, idx) =>
      idx === rowIndex ? { ...row, [field]: value } : row
    );

    setFormData((prev) => ({
      ...prev,
      qualifications: updated,
    }));
  };

  const handleAddRow = () => {
    setFormData((prev) => ({
      ...prev,
      qualifications: [...qualifications, { degree: '', institution: '', year: '' }],
    }));
  };

  const handleRemoveRow = (rowIndex) => {
    if (qualifications.length <= 4) return;
    const updated = qualifications.filter((_, idx) => idx !== rowIndex);
    setFormData((prev) => ({
      ...prev,
      qualifications: updated,
    }));
  };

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

      {/* Student Qualification Table */}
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
          className={`sfs-edu-table-wrap ${
            errors.qualifications ? 'sfs-input-error' : ''
          }`}
        >
          <table className="sfs-edu-table">
            <thead>
              <tr>
                <th className="col-sno">S. No</th>
                <th className="col-degree">Degree / Qualification</th>
                <th className="col-inst">Institution / Board / University</th>
                <th className="col-year">Year</th>
                {qualifications.length > 4 && <th className="col-act">Action</th>}
              </tr>
            </thead>
            <tbody>
              {qualifications.map((row, index) => (
                <tr key={index}>
                  <td className="sfs-edu-sno">{index + 1}</td>
                  <td>
                    <input
                      type="text"
                      value={row.degree}
                      onChange={(e) =>
                        handleRowChange(index, 'degree', e.target.value)
                      }
                      placeholder={
                        index === 0
                          ? 'e.g., SSC / 10th'
                          : index === 1
                            ? 'e.g., Intermediate / +2'
                            : index === 2
                              ? 'e.g., B.A. / B.Com / B.Sc / B.Tech / M.Tech'
                              : 'e.g., B.Th / M.Div / Other'
                      }
                      className="sfs-edu-cell-input"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={row.institution}
                      onChange={(e) =>
                        handleRowChange(index, 'institution', e.target.value)
                      }
                      placeholder="Enter school, college, or university name..."
                      className="sfs-edu-cell-input"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={row.year}
                      onChange={(e) =>
                        handleRowChange(
                          index,
                          'year',
                          e.target.value.replace(/\D/g, '').slice(0, 4)
                        )
                      }
                      placeholder="YYYY"
                      className="sfs-edu-cell-input sfs-edu-year-input"
                    />
                  </td>
                  {qualifications.length > 4 && (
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
              ))}
            </tbody>
          </table>
        </div>

        {errors.qualifications && (
          <span className="sfs-error-text">{errors.qualifications}</span>
        )}
      </div>

      {/* Referral Source Field */}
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