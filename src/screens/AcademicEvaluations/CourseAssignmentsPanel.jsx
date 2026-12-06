/**
 * ============================================================================
 * @file CourseAssignmentsPanel.jsx
 * @description Renders semester assignments and assessments per course. Batch
 *              filter dropdown, kicker label, cohort pill, and card footer
 *              batch tags are displayed only when the selected course is BTC.
 * ============================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import './CourseAssignmentsPanel.css';

const DEFAULT_COURSES = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
const SEMESTERS = [1, 2, 3, 4];

const normalizeCourseKey = (val) => {
    const compact = String(val || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '');
    if (compact === 'M.MIN' || compact === 'M.DIV' || compact === 'M.MIN/M.DIV') {
        return 'M.MIN/M.DIV';
    }
    return compact;
};

// Returns true only when the course is BTC (batches apply exclusively to BTC)
const isBtcCourse = (courseVal) => normalizeCourseKey(courseVal) === 'BTC';

export default function CourseAssignmentsPanel({
    students = [],
    initialCourse = '',
    initialBatch = '',
    authorizedApiFetch = fetch,
}) {
    const [selectedCourse, setSelectedCourse] = useState(initialCourse || 'BTC');
    const [selectedBatch, setSelectedBatch] = useState(initialBatch || 'ALL');
    const [activeSemester, setActiveSemester] = useState(1);

    const [subjects, setSubjects] = useState([]);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const showBatchControls = isBtcCourse(selectedCourse);

    // Sync if parent screen changes course or batch
    useEffect(() => {
        if (initialCourse) setSelectedCourse(initialCourse);
    }, [initialCourse]);

    useEffect(() => {
        if (initialBatch) setSelectedBatch(initialBatch);
    }, [initialBatch]);

    // Reset batch filter when switching to a non-BTC course
    useEffect(() => {
        if (!showBatchControls && selectedBatch !== 'ALL') {
            setSelectedBatch('ALL');
        }
    }, [showBatchControls, selectedBatch]);

    const availableCourses = useMemo(() => {
        const map = new Map();
        DEFAULT_COURSES.forEach((c) => {
            map.set(normalizeCourseKey(c), c);
        });
        (Array.isArray(students) ? students : []).forEach((s) => {
            const courseName = String(s.course || '').trim();
            const key = normalizeCourseKey(courseName);
            if (key && !map.has(key)) {
                map.set(key, courseName);
            }
        });
        return Array.from(map.values());
    }, [students]);

    const courseStudents = useMemo(() => {
        const targetKey = normalizeCourseKey(selectedCourse);
        return (Array.isArray(students) ? students : []).filter(
            (s) => normalizeCourseKey(s.course) === targetKey
        );
    }, [students, selectedCourse]);

    const availableBatches = useMemo(() => {
        if (!showBatchControls) return [];
        const set = new Set();
        courseStudents.forEach((s) => {
            if (s.batch && String(s.batch).trim()) {
                set.add(String(s.batch).trim());
            }
        });
        return Array.from(set).sort();
    }, [courseStudents, showBatchControls]);

    useEffect(() => {
        if (selectedBatch === 'ALL') return;
        if (!availableBatches.includes(selectedBatch)) {
            setSelectedBatch('ALL');
        }
    }, [availableBatches, selectedBatch]);

    const batchStudents = useMemo(() => {
        return courseStudents.filter((s) => {
            if (
                showBatchControls &&
                selectedBatch !== 'ALL' &&
                String(s.batch || '').trim() !== selectedBatch
            ) {
                return false;
            }
            return true;
        });
    }, [courseStudents, showBatchControls, selectedBatch]);

    useEffect(() => {
        let isMounted = true;
        (async () => {
            setLoading(true);
            setErrorMsg('');
            try {
                const res = await authorizedApiFetch(
                    `/api/course-curriculum?course=${encodeURIComponent(selectedCourse)}`
                );
                if (!res.ok) throw new Error('Failed to load course assignments');
                const data = await res.json();
                if (isMounted) {
                    setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
                }
            } catch (err) {
                console.error('Error loading course assignments:', err);
                if (isMounted) {
                    setErrorMsg('Unable to load assignments for the selected course.');
                    setSubjects([]);
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        })();

        return () => {
            isMounted = false;
        };
    }, [selectedCourse, authorizedApiFetch]);

    const semesterSubjects = useMemo(() => {
        return subjects.filter((s) => Number(s.semester_number) === Number(activeSemester));
    }, [subjects, activeSemester]);

    const batchLabel = selectedBatch === 'ALL' ? 'All Batches' : selectedBatch;

    return (
        <div className="ae-assign-panel">
            {/* Header & Course/Batch Filter Bar */}
            <div className="ae-assign-header">
                <div>
                    <span className="ae-assign-kicker">
                        {showBatchControls ? 'COURSE & BATCH ASSIGNMENTS' : 'COURSE ASSIGNMENTS'}
                    </span>
                    <h3 className="ae-assign-heading">Semester Assignments &amp; Assessments</h3>
                </div>

                <div className="ae-assign-filters">
                    <div className="ae-assign-field">
                        <label htmlFor="ae-assign-course">Course</label>
                        <select
                            id="ae-assign-course"
                            value={selectedCourse}
                            onChange={(e) => setSelectedCourse(e.target.value)}
                        >
                            {availableCourses.map((course) => (
                                <option key={course} value={course}>
                                    {course}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Show Batch dropdown only when BTC is selected */}
                    {showBatchControls && (
                        <div className="ae-assign-field">
                            <label htmlFor="ae-assign-batch">Batch</label>
                            <select
                                id="ae-assign-batch"
                                value={selectedBatch}
                                onChange={(e) => setSelectedBatch(e.target.value)}
                            >
                                <option value="ALL">All Batches</option>
                                {availableBatches.map((batch) => (
                                    <option key={batch} value={batch}>
                                        {batch}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="ae-assign-batch-pill">
                        <span>Target Cohort:</span>
                        <strong>
                            {selectedCourse}
                            {showBatchControls ? ` • ${batchLabel}` : ''} ({batchStudents.length}{' '}
                            Students)
                        </strong>
                    </div>
                </div>
            </div>

            {/* Semester Tabs */}
            <div className="ae-assign-sem-tabs" role="tablist" aria-label="Assignment Semester">
                {SEMESTERS.map((sem) => (
                    <button
                        key={sem}
                        type="button"
                        className={`ae-assign-sem-tab ${activeSemester === sem ? 'active' : ''}`}
                        onClick={() => setActiveSemester(sem)}
                    >
                        Semester {sem}
                    </button>
                ))}
            </div>

            {errorMsg && <div className="ae-assign-error">{errorMsg}</div>}

            {loading ? (
                <div className="ae-assign-empty">Loading assignments for {selectedCourse}...</div>
            ) : semesterSubjects.length === 0 ? (
                <div className="ae-assign-empty">
                    No subjects or assignments configured for <strong>{selectedCourse}</strong> — Semester{' '}
                    {activeSemester}.
                </div>
            ) : (
                <div className="ae-assign-body">
                    <p className="ae-assign-summary">
                        Showing <strong>{semesterSubjects.length}</strong> subject(s) &amp;{' '}
                        <strong>{semesterSubjects.length * 2}</strong> graded assignments for{' '}
                        <strong>
                            {selectedCourse}
                            {showBatchControls ? ` (${batchLabel})` : ''}
                        </strong>
                    </p>

                    {semesterSubjects.map((subj) => (
                        <div key={subj.id} className="ae-assign-subject-block">
                            <div className="ae-assign-subject-title">
                                <h4>{subj.subject_name}</h4>
                                <span>Semester {activeSemester}</span>
                            </div>

                            <div className="ae-assign-grid">
                                {[1, 2].map((num) => (
                                    <div key={num} className="ae-assign-card">
                                        <div className="ae-assign-card-top">
                                            <span className="ae-assign-badge">Objective</span>
                                            <span className="ae-assign-status">
                                                ● Assigned ({batchStudents.length} Students)
                                            </span>
                                        </div>

                                        <h5>Assignment {num}</h5>
                                        <span className="ae-assign-sub">Graded • {selectedCourse}</span>

                                        <div className="ae-assign-meta">
                                            <span>📄 {subj.question_count} Questions</span>
                                            <span>🕒 {subj.duration_mins} Mins</span>
                                        </div>

                                        <div className="ae-assign-footer">
                                            <span>
                                                {showBatchControls ? (
                                                    <>
                                                        Batch: <strong>{batchLabel}</strong>
                                                    </>
                                                ) : (
                                                    <>
                                                        Course: <strong>{selectedCourse}</strong>
                                                    </>
                                                )}
                                            </span>
                                            <span>
                                                Due: <strong>{String(subj.due_date || 'TBD').slice(0, 10)}</strong>
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}