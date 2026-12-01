import React from 'react';
import './ProfessorSubjectCard.css';

/**
 * Displays a single Professor's details from `public.professors` and all subjects
 * assigned to that professor in `public.professor_subjects` + `public.subjects`
 * for the selected student.
 *
 * @param {object}   prof           - Row from public.professors ({ professor_id, lecturer_key, lecturer_name })[cite: 28]
 * @param {Array}    subjects       - Joined rows from public.professor_subjects + public.subjects ({ subject_id, subject_key, subject_label })[cite: 29, 30]
 * @param {object}   evaluationsMap - Map keyed by subject_id holding the active student's evaluation record
 * @param {Function} onChange       - Callback (subjectId, fieldName, value) when a subject evaluation changes
 * @param {boolean}  isCollapsed    - Whether the professor's subject grid is collapsed
 * @param {Function} onToggle       - Callback (professorId) to toggle collapse state
 * @param {boolean}  readOnly       - True for student/anonymous roles; disables editing and uploads
 */
export default function ProfessorSubjectCard({
  prof,
  subjects = [],
  evaluationsMap = {},
  onChange,
  isCollapsed = false,
  onToggle,
  readOnly = false,
}) {
  // Capture selected video file name and pass it to parent evaluation state
  const handleFileUpload = (subjectId, e) => {
    if (readOnly) return;
    const file = e.target.files?.[0];
    if (file) {
      onChange(subjectId, 'video_file_name', file.name);
    }
    e.target.value = '';
  };

  return (
    <div className="prof-subject-card">
      {/* Professor Header Bar (from public.professors)[cite: 28] */}
      <div
        className="prof-card-header"
        role="button"
        tabIndex={0}
        aria-expanded={!isCollapsed}
        onClick={() => onToggle(prof.professor_id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle(prof.professor_id);
          }
        }}
      >
        <div className="prof-header-main">
          <div className="prof-title-wrapper">
            <span className="prof-badge">Prof #{prof.professor_id}</span>
            <h3>{prof.lecturer_name}</h3>
            {prof.lecturer_key && (
              <span className="prof-key-tag">Key: {prof.lecturer_key}</span>
            )}
            <span className="prof-subject-count">
              {subjects.length} {subjects.length === 1 ? 'Subject' : 'Subjects'}
            </span>
          </div>
        </div>

        <span className={`collapse-icon ${isCollapsed ? 'collapsed' : ''}`}>
          ▼
        </span>
      </div>

      {/* Assigned Subjects Grid for the Selected Student (from public.subjects)[cite: 29] */}
      {!isCollapsed && (
        <div className="prof-card-body">
          {subjects.length === 0 ? (
            <p className="no-subjects-text">
              No subjects mapped to {prof.lecturer_name} in professor_subjects.
            </p>
          ) : (
            <div className="subjects-column-grid">
              {subjects.map((sub) => {
                const ev = evaluationsMap[sub.subject_id] || {
                  subject_id: sub.subject_id,
                  subject_key: sub.subject_key,
                  professor_id: prof.professor_id,
                  exam: false,
                  notes: false,
                  classes: false,
                  permissions: '0',
                  video_file_name: '',
                };

                return (
                  <div key={sub.subject_id} className="subject-column-card">
                    {/* Subject Label, ID & Key Metadata */}
                    <div className="subject-card-top">
                      <div className="subject-column-title">{sub.subject_label}</div>
                      <div className="subject-prof-caption">
                        <span>{prof.lecturer_name}</span>
                        {sub.subject_key ? ` • ${sub.subject_key}` : ''}
                        {` • ID #${sub.subject_id}`}
                      </div>
                    </div>

                    {/* Submission Checkboxes: Exam Written, Notes Submitted, Classes Attended */}
                    <div className="subject-controls-inline">
                      <label className={`control-label ${readOnly ? 'disabled' : ''}`}>
                        <input
                          type="checkbox"
                          checked={!!ev.exam}
                          disabled={readOnly}
                          onChange={(e) =>
                            onChange(sub.subject_id, 'exam', e.target.checked)
                          }
                        />
                        <span>Exam Written</span>
                      </label>

                      <label className={`control-label ${readOnly ? 'disabled' : ''}`}>
                        <input
                          type="checkbox"
                          checked={!!ev.notes}
                          disabled={readOnly}
                          onChange={(e) =>
                            onChange(sub.subject_id, 'notes', e.target.checked)
                          }
                        />
                        <span>Notes Submitted</span>
                      </label>

                      <label className={`control-label ${readOnly ? 'disabled' : ''}`}>
                        <input
                          type="checkbox"
                          checked={!!ev.classes}
                          disabled={readOnly}
                          onChange={(e) =>
                            onChange(sub.subject_id, 'classes', e.target.checked)
                          }
                        />
                        <span>Classes</span>
                      </label>

                      {/* Permissions Input (0 to 20) */}
                      <div className="permissions-wrapper">
                        <span>Perm (0-20):</span>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={ev.permissions ?? '0'}
                          disabled={readOnly}
                          onChange={(e) =>
                            onChange(sub.subject_id, 'permissions', e.target.value)
                          }
                          className="styled-number-input"
                        />
                      </div>
                    </div>

                    {/* Video Upload / Recorded File Status */}
                    <div className="video-upload-row">
                      {!readOnly ? (
                        <label className="upload-file-btn">
                          Upload Video
                          <input
                            type="file"
                            accept="video/*"
                            style={{ display: 'none' }}
                            onChange={(e) => handleFileUpload(sub.subject_id, e)}
                          />
                        </label>
                      ) : (
                        <span className="video-readonly-label">Video Submission:</span>
                      )}

                      {ev.video_file_name ? (
                        <span
                          className="file-selected-badge"
                          title={ev.video_file_name}
                        >
                          {ev.video_file_name}
                        </span>
                      ) : (
                        <span className="no-file-text">No video selected</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}