/**
 * ============================================================================
 * @file CategorySubjectCard.jsx
 * @description Renders expandable Year/Semester subject cards with Exam, Notes,
 *              and Classes milestone checkboxes, 0–20 Permissions scoring, and
 *              size-validated media attachment controls (hidden when readOnly).
 *              Omits internal DB ID chips and uses zero inline CSS.
 * ============================================================================
 */

import React, { useState } from 'react';
import './CategorySubjectCard.css';
import {
  validateSelectedFile,
  MAX_EVAL_MEDIA_SIZE_MB,
} from '../../utils/fileValidation';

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
  const [uploadErrors, setUploadErrors] = useState({});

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
    <div
      className={`csc-section-wrapper csc-theme-${safeLower(catKey)}`}
      data-section={safeLower(catKey)}
    >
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
                sub?.subject_key ||
                  safeLower(subjectTitle).replace(/[^a-z0-9]+/g, '_')
              );
              const semesterLabel = String(
                sub?.assignedSemester || sub?.semester || ''
              );
              const teluguSub = String(sub?.teluguName || sub?.telugu_name || '');

              const ev = evaluationsMap?.[subjectId] || {};
              const examLocked = Boolean(ev.exam_locked);
              const examChecked = Boolean(ev.exam || examLocked);
              const notesChecked = Boolean(ev.notes);
              const classesChecked = Boolean(ev.classes);
              const checkedCount =
                (examChecked ? 1 : 0) +
                (notesChecked ? 1 : 0) +
                (classesChecked ? 1 : 0);

              const statusState =
                checkedCount === 3
                  ? 'complete'
                  : checkedCount > 0
                    ? 'progress'
                    : 'pending';
              const statusText =
                checkedCount === 3
                  ? 'Completed'
                  : checkedCount > 0
                    ? `${checkedCount}/3 Done`
                    : 'Pending';

              const permValue =
                ev.permissions !== undefined && ev.permissions !== null
                  ? String(ev.permissions)
                  : '0';
              const fileName = String(ev.video_file_name || '');
              const fileError = uploadErrors[subjectId] || '';
              const inputId = `upload-${safeLower(subjectKey)}-${subjectId}`;

              return (
                <div
                  key={subjectId}
                  className={`csc-subject-card csc-status-${statusState}`}
                >
                  {/* Zone 1: Subject Title & Completion Status */}
                  <div className="csc-card-top">
                    <div className="csc-title-stack">
                      <h5 className="csc-subject-title">{subjectTitle}</h5>
                      {teluguSub && (
                        <span className="csc-subject-telugu">{teluguSub}</span>
                      )}
                    </div>
                    <div className="csc-top-badges">
                      <span className={`csc-progress-badge is-${statusState}`}>
                        {statusText}
                      </span>
                    </div>
                  </div>

                  {/* Zone 2: Semester & Subject Code */}
                  <div className="csc-meta-row">
                    {semesterLabel && (
                      <span className="csc-semester-pill">{semesterLabel}</span>
                    )}
                    <span className="csc-key-code">{safeLower(subjectKey)}</span>
                  </div>

                  {/* Zone 3: Evaluation Checklist Panel */}
                  <div className="csc-checklist-box">
                    <div className="csc-box-caption">Evaluation Milestones</div>
                    <div className="csc-checks-grid">
                      <label
                        className={`csc-check-pill ${examChecked ? 'is-checked' : ''} ${
                          examLocked || readOnly ? 'is-locked' : ''
                        }`}
                        title={
                          examLocked
                            ? 'Automatically marked and locked because the online exam has been submitted.'
                            : undefined
                        }
                      >
                        <input
                          type="checkbox"
                          checked={examChecked}
                          disabled={readOnly || examLocked}
                          onChange={(e) => {
                            if (examLocked || readOnly) return;
                            onChange && onChange(subjectId, 'exam', e.target.checked);
                          }}
                        />
                        <span>Exam Written{examLocked ? ' 🔒' : ''}</span>
                      </label>

                      <label
                        className={`csc-check-pill ${notesChecked ? 'is-checked' : ''} ${
                          readOnly ? 'is-locked' : ''
                        }`}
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
                        className={`csc-check-pill ${classesChecked ? 'is-checked' : ''} ${
                          readOnly ? 'is-locked' : ''
                        }`}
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
                  </div>

                  {/* Zone 4: Permissions Score & File Attachment */}
                  <div className="csc-card-footer">
                    <div className="csc-perm-group">
                      <label htmlFor={`perm-${subjectId}`}>
                        Perm <span className="csc-perm-range">(0–20)</span>
                      </label>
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
                      {!readOnly && (
                        <>
                          <label
                            htmlFor={inputId}
                            className="csc-upload-btn"
                            title={`Max file size: ${MAX_EVAL_MEDIA_SIZE_MB} MB`}
                          >
                            {fileName
                              ? 'Replace File'
                              : `Upload (Max ${MAX_EVAL_MEDIA_SIZE_MB}MB)`}
                          </label>
                          <input
                            id={inputId}
                            type="file"
                            accept=".pdf,video/*,image/*"
                            disabled={readOnly}
                            className="csc-hidden-input"
                            onChange={(e) => {
                              const file = e.target.files && e.target.files[0];
                              if (!file) return;

                              const { valid, error } = validateSelectedFile(
                                file,
                                MAX_EVAL_MEDIA_SIZE_MB
                              );
                              if (!valid) {
                                setUploadErrors((prev) => ({
                                  ...prev,
                                  [subjectId]: error || 'Invalid file.',
                                }));
                                e.target.value = '';
                                return;
                              }

                              setUploadErrors((prev) => ({
                                ...prev,
                                [subjectId]: '',
                              }));

                              if (typeof onChange === 'function') {
                                onChange(subjectId, 'video_file_name', file.name);
                              }
                            }}
                          />
                        </>
                      )}
                      <span
                        className={`csc-file-name ${fileName ? 'has-file' : ''}`}
                        title={fileName || 'No file selected'}
                      >
                        {fileName || 'No file'}
                      </span>
                    </div>

                    {fileError && (
                      <div className="csc-upload-error" role="alert">
                        {fileError}
                      </div>
                    )}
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