import React from 'react';
import './CategorySubjectCard.css';

const safeLower = (val) => String(val ?? '').toLowerCase();

export default function CategorySubjectCard({
  category = {},
  subjects = [],
  evaluationsMap = {},
  onChange,
  isCollapsed = false,
  onToggle,
  readOnly = false,
}) {
  const catKey = String(category?.key || category?.section_key || 'section');
  const catBadge = String(
    category?.badge || category?.badge_code || catKey.slice(0, 3) || ''
  ).toUpperCase();
  const catLabel = String(category?.label || 'Course Category');
  const catTelugu = String(category?.teluguLabel || category?.telugu_label || '');
  const subjectList = Array.isArray(subjects) ? subjects : [];

  const handleToggle = () => {
    if (typeof onToggle === 'function') {
      onToggle(catKey);
    }
  };

  return (
    <div className="csc-section-wrapper" data-section={safeLower(catKey)}>
      <div
        className="csc-section-header"
        onClick={handleToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggle();
          }
        }}
      >
        <div className="csc-header-left">
          {catBadge && <span className="csc-badge">{catBadge}</span>}
          <div className="csc-title-block">
            <h4 className="csc-section-title">{catLabel}</h4>
            {catTelugu && <span className="csc-section-telugu">{catTelugu}</span>}
          </div>
        </div>

        <div className="csc-header-right">
          <span className="csc-count-pill">
            {subjectList.length} {subjectList.length === 1 ? 'Subject' : 'Subjects'}
          </span>
          <span className="csc-chevron" aria-hidden="true">
            {isCollapsed ? '▸' : '▾'}
          </span>
        </div>
      </div>

      {!isCollapsed && (
        <div className="csc-subjects-grid">
          {subjectList.length === 0 ? (
            <div className="csc-empty-state">No subjects in this category.</div>
          ) : (
            subjectList.map((sub, index) => {
              const subjectId = Number(sub?.subject_id ?? sub?.id ?? index + 1);
              const subjectTitle = String(
                sub?.subject_label || sub?.subject_name || 'Subject'
              );
              const subjectKey = String(
                sub?.subject_key || safeLower(subjectTitle).replace(/[^a-z0-9]+/g, '_')
              );
              const semesterLabel = String(sub?.assignedSemester || sub?.semester || '');
              const creditHours =
                sub?.credit_hours !== undefined && sub?.credit_hours !== null
                  ? `${sub.credit_hours} Cr`
                  : '';

              const ev = evaluationsMap?.[subjectId] || {};
              const examChecked = Boolean(ev.exam);
              const notesChecked = Boolean(ev.notes);
              const classesChecked = Boolean(ev.classes);
              const permValue =
                ev.permissions !== undefined && ev.permissions !== null
                  ? String(ev.permissions)
                  : '0';
              const fileName = String(ev.video_file_name || '');
              const inputId = `upload-${safeLower(subjectKey)}-${subjectId}`;

              return (
                <div key={subjectId} className="csc-subject-card">
                  <div className="csc-card-top">
                    <h5 className="csc-subject-title">{subjectTitle}</h5>
                    <span className="csc-id-chip">#{subjectId}</span>
                  </div>

                  <div className="csc-meta-row">
                    {semesterLabel && (
                      <span className="csc-semester-pill">{semesterLabel}</span>
                    )}
                    {creditHours && (
                      <span className="csc-credit-pill">{creditHours}</span>
                    )}
                    <span className="csc-key-code">{safeLower(subjectKey)}</span>
                  </div>

                  <div className="csc-checks-grid">
                    <label
                      className={`csc-check-pill ${examChecked ? 'is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={examChecked}
                        disabled={readOnly}
                        onChange={(e) =>
                          onChange && onChange(subjectId, 'exam', e.target.checked)
                        }
                      />
                      <span>Exam Written</span>
                    </label>

                    <label
                      className={`csc-check-pill ${notesChecked ? 'is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={notesChecked}
                        disabled={readOnly}
                        onChange={(e) =>
                          onChange && onChange(subjectId, 'notes', e.target.checked)
                        }
                      />
                      <span>Notes Submitted</span>
                    </label>

                    <label
                      className={`csc-check-pill ${classesChecked ? 'is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={classesChecked}
                        disabled={readOnly}
                        onChange={(e) =>
                          onChange && onChange(subjectId, 'classes', e.target.checked)
                        }
                      />
                      <span>Classes</span>
                    </label>
                  </div>

                  <div className="csc-card-footer">
                    <div className="csc-perm-group">
                      <label htmlFor={`perm-${subjectId}`}>Perm (0–20)</label>
                      <input
                        id={`perm-${subjectId}`}
                        type="number"
                        min="0"
                        max="20"
                        value={permValue}
                        disabled={readOnly}
                        onChange={(e) =>
                          onChange && onChange(subjectId, 'permissions', e.target.value)
                        }
                      />
                    </div>

                    <div className="csc-upload-group">
                      <label htmlFor={inputId} className="csc-upload-btn">
                        Upload PDF / Video
                      </label>
                      <input
                        id={inputId}
                        type="file"
                        accept=".pdf,video/*,image/*"
                        disabled={readOnly}
                        className="csc-hidden-input"
                        onChange={(e) => {
                          const file = e.target.files && e.target.files[0];
                          if (file && typeof onChange === 'function') {
                            onChange(subjectId, 'video_file_name', file.name);
                          }
                        }}
                      />
                      <span
                        className="csc-file-name"
                        title={fileName || 'No file selected'}
                      >
                        {fileName || 'No file selected'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}