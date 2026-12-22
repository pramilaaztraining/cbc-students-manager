/**
 * ============================================================================
 * @file src/screens/AcademicEvaluations/SubjectEvaluationsForm.jsx
 * @description Modular form component rendering:
 *              - Multi-column Subject Evaluations (3 columns for BTC: Old
 *                Testament, New Testament, Life of Christ; 2 columns for
 *                Year & Semester tracks).
 *              - 0–20 Permissions input clamping and multiple PDF notes proof
 *                file uploads (up to 25 MB per file, stored externally).
 *              - Practical - Morning Devotion checkboxes and attendance score
 *                (clamped to 0–20).
 * ============================================================================
 */

import React, { useState } from 'react';
import {
  MAX_PROOF_FILE_MB,
  MAX_PERMISSIONS,
  clampPermissions,
  normalizeProofFiles,
} from './academicEvaluationHelpers';
import './SubjectEvaluationsForm.css';

export default function SubjectEvaluationsForm({
  activeStudentDetails,
  targetCourseName,
  isBtcActive,
  structuredSections = [],
  totalDisplayedSubjects = 0,
  evalBySubjectKey = {},
  devotionState = {
    preaching: false,
    hosting: false,
    singing: false,
    attendance_score: 0,
  },
  savingEval = false,
  onUpdateSubject,
  onUploadProofFiles,
  onRemoveProofFile,
  onChangeDevotion,
  onSubmitForm,
}) {
  // Track collapsed state per curriculum section card
  const [collapsedSections, setCollapsedSections] = useState({});

  // Toggles visibility of the subject list inside a curriculum column card
  const toggleSectionCollapse = (sectionKey) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  };

  // Prefer formatted roll number on the submit button, falling back to student name
  const rollLabel =
    activeStudentDetails?.rollNumber && activeStudentDetails.rollNumber !== '—'
      ? activeStudentDetails.rollNumber
      : activeStudentDetails?.fullName || 'Student';

  return (
    <form onSubmit={onSubmitForm} className="ae-eval-form">
      {/* Subject Section Columns */}
      {structuredSections.length === 0 || totalDisplayedSubjects === 0 ? (
        <div className="ae-semester-card">
          <div className="ae-semester-header">
            <div className="ae-semester-title-left">
              <span className="ae-sem-code-badge">
                {isBtcActive ? 'BTC' : 'N/A'}
              </span>
              <h4>
                {isBtcActive
                  ? 'Bible Training Course — Subjects'
                  : 'No Subjects'}
              </h4>
            </div>
            <span className="ae-sem-count-pill">0 Subjects</span>
          </div>
          <div className="ae-empty-category">
            No subjects match the current filter for {targetCourseName}.
          </div>
        </div>
      ) : (
        <div
          className={`ae-sections-columns-grid ${
            isBtcActive ? 'cols-3-btc' : 'cols-2-sem'
          }`}
        >
          {structuredSections.map((sec) => {
            const isCollapsed = Boolean(collapsedSections[sec.sectionKey]);
            return (
              <section key={sec.sectionKey} className="ae-column-card">
                {/* Clickable section header to expand/collapse subjects */}
                <header
                  className="ae-column-header"
                  onClick={() => toggleSectionCollapse(sec.sectionKey)}
                >
                  <div className="ae-column-title-left">
                    <span className="ae-sem-code-badge">{sec.badgeCode}</span>
                    <div>
                      <h4>{sec.formattedLabel}</h4>
                      {sec.telugu_label && (
                        <span className="ae-sem-telugu">
                          {sec.telugu_label}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="ae-semester-header-right">
                    <span className="ae-sem-count-pill">
                      {sec.subjects.length}
                    </span>
                    <span className="ae-collapse-caret">
                      {isCollapsed ? '▸' : '▾'}
                    </span>
                  </div>
                </header>

                {/* Subject evaluation tiles for this curriculum section */}
                {!isCollapsed && (
                  <div className="ae-column-subjects-list">
                    {sec.subjects.map((sub, idx) => {
                      const subKey = String(
                        sub.subject_key || sub.subject_name
                      ).trim();
                      const entry = evalBySubjectKey[subKey] || {};
                      const proofFiles = normalizeProofFiles(entry);
                      const examLocked = Boolean(entry.exam_locked);
                      const safeKeySlug = subKey.replace(/[^a-zA-Z0-9_-]/g, '_');
                      const inputId = `proof-upload-${sec.sectionKey}-${safeKeySlug}-${idx}`;
                      const isComplete = Boolean(
                        entry.notes && entry.classes && entry.exam
                      );

                      return (
                        <div
                          key={`${sec.sectionKey}-${subKey}-${idx}`}
                          className={`ae-subject-tile ${
                            isComplete ? 'is-complete' : ''
                          }`}
                        >
                          <div className="ae-subject-tile-top">
                            <span className="ae-subject-num">{idx + 1}.</span>
                            <strong className="ae-subject-title">
                              {sub.subject_name}
                            </strong>
                            {sub.credit_hours && (
                              <span className="ae-credit-chip">
                                {sub.credit_hours} Cr
                              </span>
                            )}
                          </div>

                          {/* Notes, Classes, and Exam Checkboxes */}
                          <div className="ae-subject-checks-row">
                            <label className="ae-mini-check">
                              <input
                                type="checkbox"
                                checked={Boolean(entry.notes)}
                                onChange={(e) =>
                                  onUpdateSubject(
                                    sub,
                                    'notes',
                                    e.target.checked
                                  )
                                }
                              />
                              <span>Notes Written</span>
                            </label>

                            <label className="ae-mini-check">
                              <input
                                type="checkbox"
                                checked={Boolean(entry.classes)}
                                onChange={(e) =>
                                  onUpdateSubject(
                                    sub,
                                    'classes',
                                    e.target.checked
                                  )
                                }
                              />
                              <span>Classes</span>
                            </label>

                            <label className="ae-mini-check">
                              <input
                                type="checkbox"
                                disabled={examLocked}
                                checked={Boolean(entry.exam)}
                                onChange={(e) =>
                                  onUpdateSubject(sub, 'exam', e.target.checked)
                                }
                              />
                              <span>Exam Written</span>
                              {examLocked && (
                                <span
                                  className="ae-locked-tag"
                                  title="Verified from Online Exam Submission"
                                >
                                  Locked
                                </span>
                              )}
                            </label>
                          </div>

                          {/* Permissions Input & PDF Notes Proof Attachment */}
                          <div className="ae-subject-bottom-row">
                            <label className="ae-perm-inline">
                              <span>Permissions (0–20):</span>
                              <input
                                type="number"
                                min="0"
                                max={MAX_PERMISSIONS}
                                value={entry.permissions ?? '0'}
                                onChange={(e) =>
                                  onUpdateSubject(
                                    sub,
                                    'permissions',
                                    e.target.value
                                  )
                                }
                                onBlur={(e) =>
                                  onUpdateSubject(
                                    sub,
                                    'permissions',
                                    clampPermissions(e.target.value)
                                  )
                                }
                              />
                            </label>

                            <div className="ae-proof-inline">
                              {/* Restrict notes proof picker to PDF files only */}
                              <input
                                id={inputId}
                                type="file"
                                multiple
                                accept=".pdf,application/pdf"
                                className="ae-hidden-file-input"
                                onChange={(e) => {
                                  if (e.target.files?.length) {
                                    onUploadProofFiles(sub, e.target.files);
                                  }
                                  e.target.value = '';
                                }}
                              />
                              <label
                                htmlFor={inputId}
                                className="ae-upload-proof-btn"
                                title={`Upload PDF notes proof (max ${MAX_PROOF_FILE_MB} MB each)`}
                              >
                                {proofFiles.length > 0
                                  ? `+ Add PDF (${proofFiles.length})`
                                  : '+ Notes PDF'}
                              </label>
                            </div>
                          </div>

                          {/* Attached Proof File Badges */}
                          {proofFiles.length > 0 && (
                            <div className="ae-proof-files-stack">
                              {proofFiles.map((pf, fileIdx) => (
                                <div
                                  key={`${pf.name}-${fileIdx}`}
                                  className="ae-proof-file-badge"
                                >
                                  {pf.url ? (
                                    <a
                                      href={pf.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="ae-proof-link"
                                      title="Open uploaded PDF proof"
                                    >
                                      {pf.name}
                                    </a>
                                  ) : (
                                    <span className="ae-proof-name">
                                      {pf.name}
                                    </span>
                                  )}

                                  {pf.size_bytes > 0 && (
                                    <span className="ae-proof-meta">
                                      {(pf.size_bytes / (1024 * 1024)).toFixed(
                                        1
                                      )}{' '}
                                      MB
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    className="ae-proof-remove-btn"
                                    title={`Remove ${pf.name}`}
                                    onClick={() =>
                                      onRemoveProofFile(sub, fileIdx)
                                    }
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Practical - Morning Devotion Card */}
      <div className="ae-devotion-card">
        <div className="ae-devotion-header">
          <h4>
            Practical - Morning Devotion{' '}
            <span className="ae-devotion-te">
              (ఉదయం ప్రార్థన ఆరాధన ప్రాక్టికల్స్)
            </span>
          </h4>
          <p>
            Record participation in morning devotion duties and attendance
            scoring.
          </p>
        </div>

        <div className="ae-devotion-grid">
          <div className="ae-devotion-checks">
            <label className="ae-check-item">
              <input
                type="checkbox"
                checked={Boolean(devotionState.preaching)}
                onChange={(e) =>
                  onChangeDevotion('preaching', e.target.checked)
                }
              />
              <span>Preaching / ప్రసంగం</span>
            </label>

            <label className="ae-check-item">
              <input
                type="checkbox"
                checked={Boolean(devotionState.hosting)}
                onChange={(e) => onChangeDevotion('hosting', e.target.checked)}
              />
              <span>Hosting / నిర్వహణ</span>
            </label>

            <label className="ae-check-item">
              <input
                type="checkbox"
                checked={Boolean(devotionState.singing)}
                onChange={(e) => onChangeDevotion('singing', e.target.checked)}
              />
              <span>Singing / పాటలు</span>
            </label>
          </div>

          {/* Attendance score clamped to 0–20 using shared helper */}
          <div className="ae-devotion-marks">
            <label htmlFor="ae-attendance-marks">
              Attendance Score / Marks (0-20):
            </label>
            <input
              id="ae-attendance-marks"
              type="number"
              min="0"
              max="20"
              value={devotionState.attendance_score}
              onChange={(e) =>
                onChangeDevotion(
                  'attendance_score',
                  clampPermissions(e.target.value)
                )
              }
              onBlur={(e) =>
                onChangeDevotion(
                  'attendance_score',
                  clampPermissions(e.target.value)
                )
              }
            />
          </div>
        </div>
      </div>

      {/* Submit Evaluations & Devotions */}
      <button
        type="submit"
        disabled={savingEval}
        className="ae-full-save-btn"
      >
        ✓{' '}
        {savingEval
          ? 'Saving Academic Evaluations & Devotions...'
          : `Save Academic Evaluations & Devotions (${rollLabel})`}
      </button>
    </form>
  );
}