/**
 * @file MasterScoreSheet.jsx
 * @description Displays the Master Examination Score Sheet grouped by Academic Year / Semester,
 * supporting batch filtering, student search, CSV export, and per-student Answer Sheet PDF export.
 */

import React, { useState, useMemo } from 'react';
import {
  findSubmissionForSubject,
  formatStudentFullName,
  normalizeToken,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import { exportStudentAnswerSheetPdf } from './ExamAnswerSheetPdf';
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
  loadingData = false,
  onRefresh,
}) => {
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSemGroup, setSelectedSemGroup] = useState('ALL');

  const semesterGroups = useMemo(() => {
    const map = new Map();
    subjects.forEach((sub) => {
      const label = sub.semester_label || sub.semester || 'General';
      if (!map.has(label)) {
        map.set(label, []);
      }
      map.get(label).push(sub);
    });
    return Array.from(map.entries()).map(([label, subs]) => ({
      label,
      subjects: subs,
    }));
  }, [subjects]);

  const visibleSemGroups = useMemo(() => {
    if (selectedSemGroup === 'ALL') return semesterGroups;
    return semesterGroups.filter((g) => g.label === selectedSemGroup);
  }, [semesterGroups, selectedSemGroup]);

  const displayedSubjects = useMemo(() => {
    return visibleSemGroups.flatMap((g) => g.subjects);
  }, [visibleSemGroups]);

  const activeTrackKey = String(activeCourse?.track_key || '').toLowerCase();

  const rosterStudents = useMemo(() => {
    if (!isStaff) {
      if (studentProfile) return [studentProfile];
      return [];
    }

    return students.filter((stu) => {
      if (activeTrackKey) {
        const stuTrack = String(
          resolveCourseTrackKey(stu.course, courses) || ''
        ).toLowerCase();
        if (stuTrack && stuTrack !== activeTrackKey) {
          return false;
        }
      }

      if (batchFilter !== 'ALL') {
        const stuBatch = String(stu.batch || '').trim();
        if (normalizeToken(stuBatch) !== normalizeToken(batchFilter)) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const fullName = formatStudentFullName(stu).toLowerCase();
        const email = String(stu.email || '').toLowerCase();
        const roll = String(stu.roll_number || stu.id || '').toLowerCase();
        if (!fullName.includes(q) && !email.includes(q) && !roll.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [isStaff, studentProfile, students, activeTrackKey, courses, batchFilter, searchQuery]);

  const getStudentSubjectSubmission = (student, subjectObj) => {
    const studentSubs = submissions.filter((sub) => {
      if (
        student?.id &&
        sub.student_id &&
        Number(sub.student_id) === Number(student.id)
      ) {
        return true;
      }
      if (
        student?.email &&
        sub.email &&
        String(sub.email).trim().toLowerCase() ===
          String(student.email).trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    if (studentSubs.length === 0) return null;
    return findSubmissionForSubject(studentSubs, subjectObj);
  };

  const handleExportCsv = () => {
    const headers = [
      'Student Name',
      'Batch',
      'Email',
      ...displayedSubjects.map((s) => s.subject_name),
    ];

    const rows = rosterStudents.map((stu) => {
      const name = formatStudentFullName(stu) || stu.email || 'Student';
      const batch = stu.batch || '';
      const email = stu.email || '';
      const scoreCells = displayedSubjects.map((sub) => {
        const rec = getStudentSubjectSubmission(stu, sub);
        if (!rec) return '-';
        return `${rec.score}/${rec.total_marks}`;
      });
      return [name, batch, email, ...scoreCells];
    });

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeCourse?.course_code || 'Master'}_Scores_${selectedSemGroup}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="master-score-sheet-wrapper">
      <div className="master-score-header-bar">
        <div>
          <span className="exam-zone-kicker">
            {activeCourse?.course_name || 'ACADEMIC PROGRAM'} • SCORE LEDGER
          </span>
          <h3 className="master-score-title">
            {isStaff ? 'Master Score Sheet' : 'My Examination Scores'}
          </h3>
        </div>

        <div className="master-score-controls">
          {isStaff && (
            <>
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                aria-label="Filter by Batch"
                className="master-score-select"
              >
                {availableBatches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ALL' ? 'All Batches' : b}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student name or email..."
                className="master-score-search-input"
              />
            </>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="master-score-refresh-btn"
              disabled={loadingData}
            >
              {loadingData ? 'Refreshing...' : '↻ Refresh'}
            </button>
          )}

          {isStaff && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="master-score-export-btn"
            >
              ⬇ Export CSV
            </button>
          )}
        </div>
      </div>

      {semesterGroups.length > 0 && (
        <div className="master-score-sem-pills">
          <button
            type="button"
            className={`master-score-sem-pill ${
              selectedSemGroup === 'ALL' ? 'active' : ''
            }`}
            onClick={() => setSelectedSemGroup('ALL')}
          >
            All Semesters / Years ({subjects.length})
          </button>
          {semesterGroups.map((grp) => (
            <button
              key={grp.label}
              type="button"
              className={`master-score-sem-pill ${
                selectedSemGroup === grp.label ? 'active' : ''
              }`}
              onClick={() => setSelectedSemGroup(grp.label)}
            >
              {grp.label} ({grp.subjects.length})
            </button>
          ))}
        </div>
      )}

      {rosterStudents.length === 0 ? (
        <div className="exam-empty-box">
          No matching student records found for this filter.
        </div>
      ) : (
        <div className="master-score-table-scroll">
          <table className="master-score-table">
            <thead>
              <tr>
                <th className="sticky-col">Student</th>
                <th>Batch</th>
                {displayedSubjects.map((sub) => (
                  <th key={sub.subject_key} title={sub.semester_label || ''}>
                    <div className="master-th-subject">{sub.subject_name}</div>
                    {sub.semester_label && (
                      <div className="master-th-sem">{sub.semester_label}</div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rosterStudents.map((stu, rIdx) => {
                const fullName = formatStudentFullName(stu) || stu.email || 'Student';
                return (
                  <tr key={stu.id || stu.email || rIdx}>
                    <td className="sticky-col">
                      <div className="master-stu-name">{fullName}</div>
                      {stu.email && (
                        <div className="master-stu-email">{stu.email}</div>
                      )}
                    </td>
                    <td>
                      <span className="master-batch-tag">{stu.batch || '—'}</span>
                    </td>
                    {displayedSubjects.map((sub) => {
                      const rec = getStudentSubjectSubmission(stu, sub);
                      if (!rec) {
                        return (
                          <td key={sub.subject_key} className="master-score-empty-cell">
                            —
                          </td>
                        );
                      }

                      return (
                        <td key={sub.subject_key} className="master-score-filled-cell">
                          <div className="master-score-cell-wrap">
                            <span className="master-score-value">
                              {rec.score} / {rec.total_marks}
                            </span>
                            <button
                              type="button"
                              className="master-pdf-mini-btn"
                              title={`Download ${fullName}'s ${sub.subject_name} Answer Sheet PDF`}
                              onClick={() =>
                                exportStudentAnswerSheetPdf({
                                  studentName: rec.student_name || fullName,
                                  email: rec.email || stu.email || '',
                                  batch: stu.batch || '',
                                  course: activeCourse?.course_name || stu.course || '',
                                  subject: rec.subject || sub.subject_name,
                                  examDate: rec.exam_date || '',
                                  score: rec.score,
                                  totalMarks: rec.total_marks,
                                  breakdown: Array.isArray(rec.answers_breakdown)
                                    ? rec.answers_breakdown
                                    : [],
                                })
                              }
                            >
                              📄 PDF
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default MasterScoreSheet;