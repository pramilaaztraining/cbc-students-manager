/**
 * ============================================================================
 * @file src/screens/SemesterAssignments/SemesterAssignmentsScreen.jsx
 * @description Standalone screen for Course & Batch Semester Assignments &
 *              Assessments. Allows Admin/Faculty to filter by Course, Batch
 *              (shown only when BTC is selected), and Semester (1–4) and view
 *              subject-wise objective assignments, question counts, duration,
 *              and due dates. Approved students see their enrolled Course &
 *              Batch assignments automatically.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  useCurriculum,
  normalizeCourseKey,
  getCourseCodeFromRecord,
} from '../../context/CurriculumContext';
import { isBtcCourse } from '../../utils/courseBatchUtils';
import './SemesterAssignmentsScreen.css';

const SEMESTER_TABS = [1, 2, 3, 4];

const DEFAULT_BATCHES = [
  'Batch 8',
  'Batch 9',
  'Batch 10',
  'Batch 11',
  'Batch 12',
  'Batch 13',
  'Batch 14',
  'Batch 15',
];

export default function SemesterAssignmentsScreen({
  currentUser,
  ownStudentRecord = null,
  rows = [],
  authorizedApiFetch,
}) {
  const curriculum = useCurriculum();

  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = userRole === 'admin' || userRole === 'faculty';

  // Available courses from CurriculumContext (with safe fallback)
  const availableCourses = useMemo(() => {
    const dbCourses = Array.isArray(curriculum?.courses)
      ? curriculum.courses
          .map((c) => getCourseCodeFromRecord(c))
          .filter(Boolean)
      : [];
    return dbCourses.length > 0
      ? dbCourses
      : ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
  }, [curriculum]);

  // Available batches derived from student directory rows + active batches
  const availableBatches = useMemo(() => {
    const fromRows = Array.isArray(rows)
      ? rows
          .filter((r) => isBtcCourse(r?.course))
          .map((r) => String(r?.batch || '').trim())
          .filter(Boolean)
      : [];
    const merged = Array.from(new Set([...DEFAULT_BATCHES, ...fromRows]));
    return merged.sort((a, b) => {
      const numA = Number((a.match(/\d+/) || [0])[0]);
      const numB = Number((b.match(/\d+/) || [0])[0]);
      return numA - numB;
    });
  }, [rows]);

  const [selectedCourse, setSelectedCourse] = useState(
    ownStudentRecord?.course || 'B.Th'
  );
  const [selectedBatch, setSelectedBatch] = useState(
    ownStudentRecord?.batch || 'Batch 14'
  );
  const [activeSemester, setActiveSemester] = useState(1);
  const [semesterSubjects, setSemesterSubjects] = useState([]);
  const [loading, setLoading] = useState(false);

  const showBatchControls = isBtcCourse(selectedCourse);

  // Sync course & batch automatically when a student opens the page
  useEffect(() => {
    if (!isStaff && ownStudentRecord) {
      if (ownStudentRecord.course) setSelectedCourse(ownStudentRecord.course);
      if (ownStudentRecord.batch) setSelectedBatch(ownStudentRecord.batch);
    }
  }, [isStaff, ownStudentRecord]);

  // Count enrolled students matching the selected Course (and Batch when BTC)
  const cohortStudentCount = useMemo(() => {
    if (!isStaff) return ownStudentRecord ? 1 : 0;
    const targetCourseKey = normalizeCourseKey(selectedCourse);
    return rows.filter((s) => {
      if (normalizeCourseKey(s?.course) !== targetCourseKey) return false;
      if (
        showBatchControls &&
        String(s?.batch || '').trim().toLowerCase() !==
          selectedBatch.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    }).length;
  }, [
    isStaff,
    rows,
    ownStudentRecord,
    selectedCourse,
    selectedBatch,
    showBatchControls,
  ]);

  // Fetch semester subjects & assignment metadata from PostgreSQL
  const fetchSemesterAssignments = useCallback(async () => {
    if (!authorizedApiFetch) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        course: selectedCourse,
        semester: String(activeSemester),
      });
      const result = await authorizedApiFetch(
        `/api/course-curriculum?${params.toString()}`
      );
      const data =
        result && typeof result.json === 'function'
          ? result.ok
            ? await result.json()
            : []
          : result;

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.subjects)
          ? data.subjects
          : [];
      setSemesterSubjects(list);
    } catch {
      setSemesterSubjects([]);
    } finally {
      setLoading(false);
    }
  }, [authorizedApiFetch, selectedCourse, activeSemester]);

  useEffect(() => {
    fetchSemesterAssignments();
  }, [fetchSemesterAssignments]);

  // Filter subjects for the active semester and expand each into its graded assignments
  const subjectGroups = useMemo(() => {
    const filtered = semesterSubjects.filter(
      (sub) =>
        !sub.semester_number ||
        Number(sub.semester_number) === Number(activeSemester)
    );

    return filtered.map((sub, idx) => {
      const count = Math.max(1, Number(sub.assignments_count) || 2);
      const questionCount = Number(sub.question_count) || 15;
      const durationMins = Number(sub.duration_mins) || 30;
      const dueDate = sub.due_date
        ? String(sub.due_date).slice(0, 10)
        : '2027-02-13';

      const assignments = Array.from({ length: count }, (_, aIdx) => ({
        id: `${sub.id || idx}-a${aIdx + 1}`,
        title: `Assignment ${aIdx + 1}`,
        type: 'Objective',
        course: selectedCourse,
        batch: showBatchControls ? selectedBatch : '',
        questionCount,
        durationMins,
        dueDate,
      }));

      return {
        id: sub.id || `sub-${idx}`,
        subjectName: sub.subject_name || sub.title || `Subject ${idx + 1}`,
        semesterLabel: `Semester ${activeSemester}`,
        assignments,
      };
    });
  }, [
    semesterSubjects,
    activeSemester,
    selectedCourse,
    selectedBatch,
    showBatchControls,
  ]);

  const totalAssignmentsCount = useMemo(
    () =>
      subjectGroups.reduce((sum, grp) => sum + grp.assignments.length, 0),
    [subjectGroups]
  );

  return (
    <div className="sa-page-wrapper">
      <div className="sa-main-card">
        {/* Top Accent Strip & Header Controls */}
        <div className="sa-header-bar">
          <div>
            <span className="sa-kicker">
              {showBatchControls
                ? 'COURSE & BATCH ASSIGNMENTS'
                : 'COURSE ASSIGNMENTS'}
            </span>
            <h1 className="sa-title">
              Semester Assignments &amp; Assessments
            </h1>
          </div>

          <div className="sa-controls">
            <div className="sa-control-group">
              <label htmlFor="sa-course-select" className="sa-control-label">
                Course
              </label>
              <select
                id="sa-course-select"
                className="sa-select"
                value={selectedCourse}
                disabled={!isStaff}
                onChange={(e) => setSelectedCourse(e.target.value)}
              >
                {availableCourses.map((courseName) => (
                  <option key={courseName} value={courseName}>
                    {courseName}
                  </option>
                ))}
              </select>
            </div>

            {showBatchControls && (
              <div className="sa-control-group">
                <label htmlFor="sa-batch-select" className="sa-control-label">
                  Batch
                </label>
                <select
                  id="sa-batch-select"
                  className="sa-select"
                  value={selectedBatch}
                  disabled={!isStaff}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                >
                  {availableBatches.map((batchName) => (
                    <option key={batchName} value={batchName}>
                      {batchName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sa-cohort-pill">
              Target Cohort:{' '}
              <strong>
                {selectedCourse}
                {showBatchControls ? ` • ${selectedBatch}` : ''} (
                {cohortStudentCount} Students)
              </strong>
            </div>
          </div>
        </div>

        {/* Semester Tabs */}
        <div
          className="sa-semester-tabs"
          role="tablist"
          aria-label="Semester Tabs"
        >
          {SEMESTER_TABS.map((semNum) => (
            <button
              key={semNum}
              type="button"
              role="tab"
              aria-selected={activeSemester === semNum}
              className={`sa-semester-tab ${
                activeSemester === semNum ? 'active' : ''
              }`}
              onClick={() => setActiveSemester(semNum)}
            >
              Semester {semNum}
            </button>
          ))}
        </div>

        {/* Summary Line */}
        <p className="sa-summary-text">
          Showing <strong>{subjectGroups.length}</strong> subject(s) &amp;{' '}
          <strong>{totalAssignmentsCount}</strong> graded assignments for{' '}
          <strong>
            {selectedCourse}
            {showBatchControls ? ` (${selectedBatch})` : ''}
          </strong>
        </p>

        {/* Subject & Assignment Cards */}
        {loading ? (
          <div className="sa-empty-state">Loading semester assignments...</div>
        ) : subjectGroups.length === 0 ? (
          <div className="sa-empty-state">
            No graded assignments configured yet for {selectedCourse} — Semester{' '}
            {activeSemester}.
          </div>
        ) : (
          <div className="sa-subject-list">
            {subjectGroups.map((group) => (
              <section key={group.id} className="sa-subject-block">
                <div className="sa-subject-header">
                  <h2 className="sa-subject-title">{group.subjectName}</h2>
                  <span className="sa-semester-badge">
                    {group.semesterLabel}
                  </span>
                </div>

                <div className="sa-assignments-grid">
                  {group.assignments.map((item) => (
                    <article key={item.id} className="sa-assignment-card">
                      <div className="sa-card-top">
                        <span className="sa-type-pill">{item.type}</span>
                        <span className="sa-assigned-status">
                          • Assigned ({cohortStudentCount} Students)
                        </span>
                      </div>

                      <h3 className="sa-assignment-title">{item.title}</h3>
                      <p className="sa-assignment-subtitle">
                        Graded • {item.course}
                      </p>

                      <div className="sa-meta-chips">
                        <span className="sa-meta-chip">
                          📄 {item.questionCount} Questions
                        </span>
                        <span className="sa-meta-chip">
                          🕒 {item.durationMins} Mins
                        </span>
                      </div>

                      <div className="sa-card-footer">
                        <span>
                          {showBatchControls ? (
                            <>
                              Batch: <strong>{item.batch}</strong>
                            </>
                          ) : (
                            <>
                              Course: <strong>{item.course}</strong>
                            </>
                          )}
                        </span>
                        <span>
                          Due: <strong>{item.dueDate}</strong>
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}