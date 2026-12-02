import React from 'react';
import './CategorySubjectCard.css';

/**
 * Displays a Subject Category (Old Testament, New Testament, Life of Christ)
 * with Telugu subject names, course-wise semester tags, and PDF/Video upload.
 */
export default function CategorySubjectCard({
    category,
    subjects = [],
    evaluationsMap = {},
    onChange,
    isCollapsed = false,
    onToggle,
    readOnly = false,
}) {
    const handleFileUpload = (subjectId, e) => {
        if (readOnly) return;
        const file = e.target.files?.[0];
        if (file) {
            onChange(subjectId, 'video_file_name', file.name);
        }
        e.target.value = '';
    };

    const completedExamsCount = subjects.filter(
        (s) => Boolean(evaluationsMap[s.subject_id]?.exam)
    ).length;

    return (
        <div className="cat-subject-card">
            <div
                className="cat-card-header"
                role="button"
                tabIndex={0}
                aria-expanded={!isCollapsed}
                onClick={() => onToggle(category.key)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onToggle(category.key);
                    }
                }}
            >
                <div className="cat-header-main">
                    <div className="cat-title-wrapper">
                        <span className={`cat-badge cat-badge-${category.badgeCode.toLowerCase()}`}>
                            {category.badgeCode}
                        </span>
                        <h3>{category.label}</h3>
                        {category.teluguLabel && (
                            <span className="cat-telugu-tag">{category.teluguLabel}</span>
                        )}
                        <span className="cat-subject-count">
                            {subjects.length} {subjects.length === 1 ? 'Subject' : 'Subjects'}
                        </span>
                        <span className="cat-progress-pill">
                            Exams: {completedExamsCount}/{subjects.length}
                        </span>
                    </div>
                </div>

                <span className={`collapse-icon ${isCollapsed ? 'collapsed' : ''}`}>
                    ▼
                </span>
            </div>

            {!isCollapsed && (
                <div className="cat-card-body">
                    {subjects.length === 0 ? (
                        <p className="no-subjects-text">
                            No subjects mapped under {category.label}.
                        </p>
                    ) : (
                        <div className="subjects-column-grid">
                            {subjects.map((sub) => {
                                const ev = evaluationsMap[sub.subject_id] || {
                                    subject_id: sub.subject_id,
                                    subject_key: sub.subject_key,
                                    exam: false,
                                    notes: false,
                                    classes: false,
                                    permissions: '0',
                                    video_file_name: '',
                                };

                                const isComplete = Boolean(ev.exam && ev.notes && ev.classes);

                                return (
                                    <div
                                        key={sub.subject_id}
                                        className={`subject-column-card ${isComplete ? 'completed' : ''}`}
                                    >
                                        <div className="subject-card-top">
                                            <div className="subject-title-row">
                                                <div>
                                                    <div className="subject-column-title">{sub.subject_label}</div>
                                                    {sub.teluguName && (
                                                        <div className="subject-telugu-subtitle">
                                                            {sub.teluguName}
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="subject-id-chip">#{sub.subject_id}</span>
                                            </div>
                                            <div className="subject-meta-row">
                                                <span className="subject-semester-badge">
                                                    {sub.assignedSemester}
                                                </span>
                                                {sub.subject_key && (
                                                    <span className="subject-key-caption">
                                                        {sub.subject_key}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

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

                                        <div className="video-upload-row">
                                            {!readOnly ? (
                                                <label className="upload-file-btn">
                                                    Upload PDF / Video
                                                    <input
                                                        type="file"
                                                        accept="video/*,application/pdf,.pdf"
                                                        style={{ display: 'none' }}
                                                        onChange={(e) => handleFileUpload(sub.subject_id, e)}
                                                    />
                                                </label>
                                            ) : (
                                                <span className="video-readonly-label">File:</span>
                                            )}

                                            {ev.video_file_name ? (
                                                <span
                                                    className="file-selected-badge"
                                                    title={ev.video_file_name}
                                                >
                                                    {ev.video_file_name}
                                                </span>
                                            ) : (
                                                <span className="no-file-text">No file selected</span>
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