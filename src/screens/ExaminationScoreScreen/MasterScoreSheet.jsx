/**
 * @file MasterScoreSheet.jsx
 * @description Dynamic Master Score Sheet (Staff) & Personal Score Report (Student)
 * organized into clearly separated sections:
 *   1. Filter & Export Toolbar Box (with reusable searchable StudentSearchSelect)
 *   2. 4-Column Year & Semester Category Cards
 *   3. Clean Subject Marks Table (zero horizontal scrollbar, zero inline CSS)
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  calculatePercentage,
  findSubmissionForSubject,
  formatStudentFullName,
  getYearSemesterHeading,
  groupSubjectsByYearSemester,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import StudentSearchSelect from '../../components/CommonScreenComponents/StudentSearchSelect';
import './MasterScoreSheet.css';

const MasterScoreSheet = ({
  isStaff,
  courses = [],
  activeCourse,
  subjects = [],
  students = [],
  studentProfile,
  submissions = [],
  availableBatches = ['ALL'],
  loadingData,
  onRefresh,
}) => {
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [activeSemHeading, setActiveSemHeading] = useState('');

  // Group subjects by Year & Semester
  const semesterColumnGroups = useMemo(
    () => groupSubjectsByYearSemester(subjects),
    [subjects]
  );

  // Sync active semester card whenever course changes
  useEffect(() => {
    if (
      semesterColumnGroups.length > 0 &&
      !semesterColumnGroups.some((g) => g.title === activeSemHeading)
    ) {
      setActiveSemHeading(semesterColumnGroups[0].title);
    }
  }, [semesterColumnGroups, activeSemHeading]);

  // Reset selected student to ALL when course or batch changes
  useEffect(() => {
    setSelectedStudentId('ALL');
  }, [activeCourse?.track_key, batchFilter]);

  const activeSemIndex = useMemo(() => {
    const idx = semesterColumnGroups.findIndex(
      (g) => g.title === activeSemHeading
    );
    return idx >= 0 ? idx : 0;
  }, [semesterColumnGroups, activeSemHeading]);

  const activeGroup = semesterColumnGroups[activeSemIndex] || {
    title: 'Subjects',
    subjects: [],
  };

  // Students eligible for the selected Course Track & Batch (feeds StudentSearchSelect)
  const courseBatchStudents = useMemo(() => {
    if (!isStaff) {
      return studentProfile ? [studentProfile] : [];
    }

    const targetTrack = activeCourse?.track_key;

    return students.filter((stu) => {
      if (targetTrack && courses.length > 0) {
        const stuTrack = resolveCourseTrackKey(stu.course, courses);
        if (stuTrack !== targetTrack) return false;
      }
      if (batchFilter !== 'ALL' && String(stu.batch || '').trim() !== batchFilter) {
        return false;
      }
      return true;
    });
  }, [isStaff, studentProfile, students, activeCourse, courses, batchFilter]);

  // Final filtered rows for the score table
  const targetStudents = useMemo(() => {
    if (!isStaff) return courseBatchStudents;
    if (!selectedStudentId || String(selectedStudentId).toUpperCase() === 'ALL') {
      return courseBatchStudents;
    }
    return courseBatchStudents.filter(
      (stu) => String(stu.id) === String(selectedStudentId)
    );
  }, [isStaff, courseBatchStudents, selectedStudentId]);

  const submissionsByStudentId = useMemo(() => {
    const map = {};
    submissions.forEach((sub) => {
      const sid = String(sub.student_id || '').trim();
      if (!map[sid]) map[sid] = [];
      map[sid].push(sub);
    });
    return map;
  }, [submissions]);

  const handleExportCsv = () => {
    const headers = [
      'Student ID',
      'Student Name',
      'Batch',
      'Course',
      ...subjects.map(
        (s) => `${getYearSemesterHeading(s)} - ${s.subject_name}`
      ),
      'Total Scored',
      'Max Possible',
      'Percentage',
    ];

    const csvRows = [headers.join(',')];

    targetStudents.forEach((stu) => {
      const stuSubs = submissionsByStudentId[String(stu.id)] || [];
      let totalScored = 0;
      let totalMax = 0;

      const subjectCells = subjects.map((sub) => {
        const match = findSubmissionForSubject(stuSubs, sub);
        if (!match) return '"-"';
        totalScored += Number(match.score) || 0;
        totalMax += Number(match.total_marks) || 0;
        return `"${match.score}/${match.total_marks}"`;
      });

      const pct = calculatePercentage(totalScored, totalMax);
      const row = [
        `"${stu.id}"`,
        `"${formatStudentFullName(stu).replace(/"/g, '""')}"`,
        `"${stu.batch || ''}"`,
        `"${stu.course || ''}"`,
        ...subjectCells,
        totalScored,
        totalMax,
        `"${pct}%"`,
      ];
      csvRows.push(row.join(','));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeCourse?.track_key || 'curriculum'}_master_scores.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mss-sections-stack">
      {/* Section A: Separated Filter & Export Control Bar */}
      <div className="mss-filter-card">
        <div className="mss-filter-header">
          <div>
            <span className="mss-step-kicker">Step 2 • Filter Student Records</span>
            <h3 className="mss-title">
              {activeCourse?.title || activeCourse?.course_name || 'Master Score Sheet'}
            </h3>
          </div>

          <div className="mss-controls">
            {isStaff && (
              <select
                className="mss-select"
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                aria-label="Filter by Batch"
              >
                {availableBatches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ALL' ? 'All Batches' : b}
                  </option>
                ))}
              </select>
            )}

            <span className="mss-students-badge">
              {targetStudents.length} Student{targetStudents.length === 1 ? '' : 's'}
            </span>

            <button
              type="button"
              className="mss-btn mss-btn-primary"
              onClick={onRefresh}
              disabled={loadingData}
            >
              {loadingData ? 'Refreshing...' : 'Refresh'}
            </button>

            <button
              type="button"
              className="mss-btn mss-btn-export"
              onClick={handleExportCsv}
              disabled={targetStudents.length === 0}
            >
              Export CSV
            </button>
          </div>
        </div>

        {isStaff && (
          <StudentSearchSelect
            inputId="mss-student-directory-search"
            label=""
            placeholder="Type Student ID, Name, District, or Batch to filter score sheet..."
            students={courseBatchStudents}
            selectedStudentId={selectedStudentId}
            allowAllOption={true}
            allOptionLabel={`ALL STUDENTS (${courseBatchStudents.length})`}
            onSelectStudent={(id) => setSelectedStudentId(id || 'ALL')}
          />
        )}
      </div>

      {/* Section B: Separated Year & Semester Category Cards */}
      {semesterColumnGroups.length > 0 && (
        <div className="mss-semester-card-panel">
          <span className="mss-step-kicker">
            Step 3 • Select Academic Year &amp; Semester Category
          </span>
          <div className="mss-sem-grid" role="tablist">
            {semesterColumnGroups.map((group, idx) => {
              const isSelected = group.title === activeGroup.title;
              const parts = group.title.split('—').map((s) => s.trim());
              const yearLine = parts[0] || group.title;
              const semLine = parts[1] || '';

              return (
                <button
                  key={group.title}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`mss-sem-category-card mss-sem-tab-theme-${idx % 4} ${isSelected ? 'is-active' : ''
                    }`}
                  onClick={() => setActiveSemHeading(group.title)}
                >
                  <div className="mss-sem-card-top">
                    <span className="mss-sem-year-label">{yearLine}</span>
                    <span className="mss-sem-tab-badge">
                      {group.subjects.length} Subjects
                    </span>
                  </div>
                  {semLine && (
                    <span className="mss-sem-sub-label">{semLine}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Section C: Separated Score Matrix Table */}
      <div className="mss-table-card">
        <div className="mss-table-shell">
          <table className="mss-table">
            <thead>
              {/* Tier 1: Active Year & Semester Banner */}
              <tr className="mss-tier1-row">
                <th rowSpan={2} className="mss-th-corner mss-col-id">
                  ID
                </th>
                <th rowSpan={2} className="mss-th-corner mss-col-student">
                  Student Name
                </th>
                <th
                  colSpan={Math.max(activeGroup.subjects.length, 1)}
                  className={`mss-th-sem-group mss-sem-theme-${activeSemIndex % 4}`}
                >
                  <span className="mss-sem-group-label">{activeGroup.title}</span>
                  <span className="mss-sem-group-count">
                    {activeGroup.subjects.length} Subjects
                  </span>
                </th>
                <th rowSpan={2} className="mss-th-corner mss-col-total">
                  Sem Total
                </th>
                <th rowSpan={2} className="mss-th-corner mss-col-total">
                  Overall
                </th>
              </tr>

              {/* Tier 2: Individual Subject Headings */}
              <tr className="mss-tier2-row">
                {activeGroup.subjects.map((sub) => (
                  <th
                    key={sub.subject_key}
                    className={`mss-th-subject mss-sem-subtheme-${activeSemIndex % 4
                      }`}
                  >
                    {sub.subject_name}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {targetStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeGroup.subjects.length + 4}
                    className="mss-empty-cell"
                  >
                    No enrolled students found for{' '}
                    <strong>{activeCourse?.course_name || 'this course'}</strong>{' '}
                    with the selected batch/search filter.
                  </td>
                </tr>
              ) : (
                targetStudents.map((stu) => {
                  const stuSubs = submissionsByStudentId[String(stu.id)] || [];

                  let semScored = 0;
                  let semMax = 0;

                  let overallScored = 0;
                  let overallMax = 0;
                  subjects.forEach((sub) => {
                    const m = findSubmissionForSubject(stuSubs, sub);
                    if (m) {
                      overallScored += Number(m.score) || 0;
                      overallMax += Number(m.total_marks) || 0;
                    }
                  });

                  return (
                    <tr key={stu.id} className="mss-body-row">
                      <td className="mss-td-id">#{stu.id}</td>

                      <td className="mss-td-student">
                        <div className="mss-student-name">
                          {formatStudentFullName(stu)}
                        </div>
                        <div className="mss-student-meta">
                          <span className="mss-batch-tag">
                            {stu.batch || 'No Batch'}
                          </span>
                          <span className="mss-course-tag">
                            {stu.course || 'BTC'}
                          </span>
                        </div>
                      </td>

                      {activeGroup.subjects.map((sub) => {
                        const match = findSubmissionForSubject(stuSubs, sub);
                        if (match) {
                          semScored += Number(match.score) || 0;
                          semMax += Number(match.total_marks) || 0;
                        }

                        return (
                          <td key={sub.subject_key} className="mss-td-score">
                            <span
                              className={`mss-score-pill ${match ? 'is-scored' : 'is-pending'
                                }`}
                            >
                              {match
                                ? `${match.score}/${match.total_marks}`
                                : '—'}
                            </span>
                          </td>
                        );
                      })}

                      <td className="mss-td-total">
                        <span
                          className={`mss-total-pill ${semMax > 0 ? 'has-total' : ''
                            }`}
                        >
                          {semMax > 0 ? `${semScored}/${semMax}` : '0 / 0'}
                        </span>
                      </td>

                      <td className="mss-td-total">
                        <span
                          className={`mss-total-pill ${overallMax > 0 ? 'has-total' : ''
                            }`}
                        >
                          {overallMax > 0
                            ? `${overallScored}/${overallMax} (${calculatePercentage(
                              overallScored,
                              overallMax
                            )}%)`
                            : '0 / 0'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Footer Bar */}
          <div className="mss-footer">
            <span className="mss-footer-track">
              Program:{' '}
              <strong>
                {activeCourse?.title || activeCourse?.course_name || 'Curriculum'}
              </strong>{' '}
              • Category: <strong>{activeGroup.title}</strong>
            </span>
            <span className="mss-footer-summary">
              {subjects.length} Subjects • {targetStudents.length} Students
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MasterScoreSheet;