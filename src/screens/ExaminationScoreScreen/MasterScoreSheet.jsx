/**
 * @file MasterScoreSheet.jsx
 * @description Master Examination Score Sheet displaying subjects in a clean
 * Year & Semester grid table (Student | Batch | Subjects | Overall | PDF)
 * with single-line semester pills, zero horizontal scrollbars, plus Master Roster PDF
 * and Student Score Report PDF exports.
 */

import React, { useState, useMemo } from 'react';
import {
  calculatePercentage,
  findSubmissionForSubject,
  formatStudentFullName,
  groupSubjectsByYearSemester,
  normalizeToken,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import {
  exportMasterScoreSheetPdf,
  exportStudentAnswerSheetPdf,
  exportStudentScoreReportPdf,
} from './ExamAnswerSheetPdf';
import './MasterScoreSheet.css';

const SEMESTER_THEMES = [
  {
    code: 'Y1 • S1',
    tone: 'blue',
    match: ['first year • first semester', 'first year — first semester', 'semester 1'],
  },
  {
    code: 'Y1 • S2',
    tone: 'teal',
    match: ['first year • second semester', 'first year — second semester', 'semester 2'],
  },
  {
    code: 'Y2 • S1',
    tone: 'amber',
    match: ['second year • first semester', 'second year — first semester', 'semester 3'],
  },
  {
    code: 'Y2 • S2',
    tone: 'indigo',
    match: ['second year • second semester', 'second year — second semester', 'semester 4'],
  },
];

const resolveSemesterTheme = (label, index = 0) => {
  const norm = String(label || '').toLowerCase();
  const found = SEMESTER_THEMES.find((t) =>
    t.match.some((m) => norm.includes(m))
  );
  if (found) return found;
  const fallback = SEMESTER_THEMES[index % SEMESTER_THEMES.length];
  return {
    code: `SEM ${index + 1}`,
    tone: fallback.tone,
  };
};

const getInitials = (name) => {
  const cleaned = String(name || '')
    .replace(/^(Sis\.|Bro\.|Pr\.|Rev\.|Dr\.|Mrs\.|Mr\.|Ms\.)\s*/i, '')
    .trim();
  if (!cleaned) return 'ST';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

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
    const grouped = groupSubjectsByYearSemester(subjects);
    return grouped.map((grp, idx) => {
      const theme = resolveSemesterTheme(grp.title, idx);
      return {
        label: grp.title,
        code: theme.code,
        tone: theme.tone,
        subjects: grp.subjects,
      };
    });
  }, [subjects]);

  const visibleSemGroups = useMemo(() => {
    if (selectedSemGroup === 'ALL') return semesterGroups;
    return semesterGroups.filter((g) => g.label === selectedSemGroup);
  }, [semesterGroups, selectedSemGroup]);

  const displayedSubjects = useMemo(() => {
    return visibleSemGroups.flatMap((g) =>
      g.subjects.map((sub) => ({
        ...sub,
        _semTone: g.tone,
        _semCode: g.code,
        _semLabel: g.label,
      }))
    );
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
      ...displayedSubjects.map((s) => `${s.subject_name} (${s._semCode})`),
      'Total Score',
      'Percentage',
    ];

    const rows = rosterStudents.map((stu) => {
      const name = formatStudentFullName(stu) || stu.email || 'Student';
      const batch = stu.batch || '';
      const email = stu.email || '';
      let earnedTotal = 0;
      let maxTotal = 0;

      const scoreCells = displayedSubjects.map((sub) => {
        const rec = getStudentSubjectSubmission(stu, sub);
        if (!rec) return '-';
        earnedTotal += Number(rec.score) || 0;
        maxTotal += Number(rec.total_marks) || 0;
        return `${rec.score}/${rec.total_marks}`;
      });

      const pct = maxTotal > 0 ? `${calculatePercentage(earnedTotal, maxTotal)}%` : '-';
      const totalStr = maxTotal > 0 ? `${earnedTotal}/${maxTotal}` : '-';
      return [name, batch, email, ...scoreCells, totalStr, pct];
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

  const handleExportMasterPdf = () => {
    const records = rosterStudents.map((stu) => {
      const name = formatStudentFullName(stu) || stu.email || 'Student';
      let earnedTotal = 0;
      let maxTotal = 0;

      const subjectScores = displayedSubjects.map((sub) => {
        const rec = getStudentSubjectSubmission(stu, sub);
        if (!rec) {
          return {
            subjectName: sub.subject_name,
            semCode: sub._semCode,
            scoreText: '—',
            attempted: false,
          };
        }
        const sVal = Number(rec.score) || 0;
        const tVal = Number(rec.total_marks) || 0;
        earnedTotal += sVal;
        maxTotal += tVal;
        return {
          subjectName: sub.subject_name,
          semCode: sub._semCode,
          scoreText: `${sVal}/${tVal}`,
          attempted: true,
        };
      });

      return {
        studentName: name,
        batch: stu.batch || '—',
        email: stu.email || '—',
        subjectScores,
        totalText: maxTotal > 0 ? `${earnedTotal}/${maxTotal}` : 'Pending',
        percentageText:
          maxTotal > 0 ? `${calculatePercentage(earnedTotal, maxTotal)}%` : '—',
      };
    });

    exportMasterScoreSheetPdf({
      courseName: activeCourse?.course_name || 'Academic Program',
      semesterFilterLabel:
        selectedSemGroup === 'ALL' ? 'All Semesters & Years' : selectedSemGroup,
      batchFilterLabel: batchFilter === 'ALL' ? 'All Batches' : batchFilter,
      subjects: displayedSubjects,
      records,
    });
  };

  const handleExportSingleStudentPdf = (stu) => {
    const fullName = formatStudentFullName(stu) || stu.email || 'Student';
    let earnedTotal = 0;
    let maxTotal = 0;

    const groupedReport = visibleSemGroups.map((grp) => {
      const items = grp.subjects.map((sub) => {
        const rec = getStudentSubjectSubmission(stu, sub);
        if (!rec) {
          return {
            subjectName: sub.subject_name,
            credits: sub.credit_hours || sub.credits || '',
            score: null,
            totalMarks: null,
            percentage: null,
            examDate: '',
            status: 'Not Attempted',
          };
        }
        const sVal = Number(rec.score) || 0;
        const tVal = Number(rec.total_marks) || 0;
        const pct = calculatePercentage(sVal, tVal);
        earnedTotal += sVal;
        maxTotal += tVal;
        return {
          subjectName: sub.subject_name,
          credits: sub.credit_hours || sub.credits || '',
          score: sVal,
          totalMarks: tVal,
          percentage: pct,
          examDate: rec.exam_date || '',
          status: pct >= 40 ? 'PASS' : 'NEEDS REVIEW',
        };
      });

      return {
        semCode: grp.code,
        semLabel: grp.label,
        items,
      };
    });

    exportStudentScoreReportPdf({
      studentName: fullName,
      email: stu.email || '',
      batch: stu.batch || '',
      courseName: activeCourse?.course_name || stu.course || '',
      semesterFilterLabel:
        selectedSemGroup === 'ALL' ? 'All Semesters & Years' : selectedSemGroup,
      groupedReport,
      earnedTotal,
      maxTotal,
    });
  };

  return (
    <div className="master-score-sheet-wrapper">
      {/* Top Toolbar */}
      <div className="master-score-header-bar">
        <div className="master-score-heading-block">
          <span className="exam-zone-kicker">
            {activeCourse?.course_name || 'ACADEMIC PROGRAM'} • SCORE LEDGER
          </span>
          <div className="master-score-title-row">
            <h3 className="master-score-title">
              {isStaff ? 'Master Score Sheet' : 'My Examination Scores'}
            </h3>
            <span className="master-score-roster-pill">
              {rosterStudents.length}{' '}
              {rosterStudents.length === 1 ? 'Student' : 'Students'}
            </span>
          </div>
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
                placeholder="Search student..."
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

          <button
            type="button"
            onClick={handleExportMasterPdf}
            className="master-score-pdf-btn"
            disabled={rosterStudents.length === 0}
          >
            📄 Export PDF
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="master-score-export-btn"
              disabled={rosterStudents.length === 0}
            >
              ⬇ CSV
            </button>
          )}
        </div>
      </div>

      {/* Year & Semester Filter Pills (Single Line) */}
      {semesterGroups.length > 0 && (
        <div className="master-sem-pills-row">
          <button
            type="button"
            className={`master-sem-pill ${selectedSemGroup === 'ALL' ? 'active' : ''
              }`}
            onClick={() => setSelectedSemGroup('ALL')}
          >
            All ({subjects.length})
          </button>
          {semesterGroups.map((grp) => {
            const compactLabel = grp.label
              .replace(/First Year/i, 'Year 1')
              .replace(/Second Year/i, 'Year 2')
              .replace(/Third Year/i, 'Year 3')
              .replace(/First Semester/i, 'Sem 1')
              .replace(/Second Semester/i, 'Sem 2')
              .replace(/\s*[—–-]\s*/g, ' • ');

            return (
              <button
                key={grp.label}
                type="button"
                className={`master-sem-pill ${selectedSemGroup === grp.label ? 'active' : ''
                  }`}
                onClick={() => setSelectedSemGroup(grp.label)}
                title={grp.label}
              >
                {compactLabel} ({grp.subjects.length})
              </button>
            );
          })}
        </div>
      )}

      {/* Year & Semester Grid Tables (Fits 100% Width — Zero Horizontal Scrollbars) */}
      {rosterStudents.length === 0 ? (
        <div className="exam-empty-box">
          No matching student records found for this filter.
        </div>
      ) : (
        <div className="master-year-sem-grids-stack">
          {visibleSemGroups.map((grp) => (
            <div
              key={grp.label}
              className={`master-sem-grid-card tone-${grp.tone}`}
            >
              {/* Year / Semester Section Header */}
              <div className={`master-sem-grid-banner tone-${grp.tone}`}>
                <div className="master-sem-grid-banner-left">
                  <span className={`master-sem-code-pill tone-${grp.tone}`}>
                    {grp.code}
                  </span>
                  <h4 className="master-sem-grid-title">{grp.label}</h4>
                </div>
                <span className="master-sem-grid-meta">
                  {grp.subjects.length} Subjects
                </span>
              </div>

              {/* Responsive 100%-Width Grid Table */}
              <table className="master-grid-table">
                <thead>
                  <tr>
                    <th className="col-student">Student</th>
                    <th className="col-batch">Batch</th>
                    {grp.subjects.map((sub) => (
                      <th key={sub.subject_key} className="col-subject">
                        <span className="th-subject-label">
                          {sub.subject_name}
                        </span>
                      </th>
                    ))}
                    <th className="col-total">Total / %</th>
                    <th className="col-pdf">Report</th>
                  </tr>
                </thead>
                <tbody>
                  {rosterStudents.map((stu, rIdx) => {
                    const fullName =
                      formatStudentFullName(stu) || stu.email || 'Student';
                    let semEarned = 0;
                    let semMax = 0;
                    let semAttempted = 0;

                    const subjectCells = grp.subjects.map((sub) => {
                      const rec = getStudentSubjectSubmission(stu, sub);
                      if (!rec) {
                        return (
                          <td
                            key={sub.subject_key}
                            className="cell-subject empty"
                          >
                            <span className="grid-dash">—</span>
                          </td>
                        );
                      }

                      const sVal = Number(rec.score) || 0;
                      const tVal = Number(rec.total_marks) || 0;
                      const pct = calculatePercentage(sVal, tVal);
                      semEarned += sVal;
                      semMax += tVal;
                      semAttempted += 1;

                      return (
                        <td
                          key={sub.subject_key}
                          className="cell-subject scored"
                        >
                          <div className="grid-score-cell">
                            <span
                              className={`grid-score-pill ${pct >= 40 ? 'pass' : 'low'
                                }`}
                            >
                              {sVal}/{tVal}
                            </span>
                            <button
                              type="button"
                              className="grid-ans-pdf-btn"
                              title={`Download ${fullName}'s ${sub.subject_name} Answer Sheet PDF`}
                              onClick={() =>
                                exportStudentAnswerSheetPdf({
                                  studentName: rec.student_name || fullName,
                                  email: rec.email || stu.email || '',
                                  batch: stu.batch || '',
                                  course:
                                    activeCourse?.course_name ||
                                    stu.course ||
                                    '',
                                  subject: rec.subject || sub.subject_name,
                                  examDate: rec.exam_date || '',
                                  score: rec.score,
                                  totalMarks: rec.total_marks,
                                  breakdown: Array.isArray(
                                    rec.answers_breakdown
                                  )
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
                    });

                    const semPct =
                      semMax > 0
                        ? calculatePercentage(semEarned, semMax)
                        : null;

                    return (
                      <tr key={`${grp.label}-${stu.id || stu.email || rIdx}`}>
                        <td className="cell-student">
                          <div className="grid-stu-wrap">
                            <span className="grid-stu-avatar">
                              {getInitials(fullName)}
                            </span>
                            <span className="grid-stu-name" title={fullName}>
                              {fullName}
                            </span>
                          </div>
                        </td>
                        <td className="cell-batch">
                          <span className="grid-batch-pill">
                            {stu.batch || '—'}
                          </span>
                        </td>
                        {subjectCells}
                        <td className="cell-total">
                          {semAttempted > 0 ? (
                            <div className="grid-total-stack">
                              <strong>
                                {semEarned}/{semMax}
                              </strong>
                              <span
                                className={
                                  semPct >= 40 ? 'pct-pass' : 'pct-low'
                                }
                              >
                                {semPct}%
                              </span>
                            </div>
                          ) : (
                            <span className="grid-pending">Pending</span>
                          )}
                        </td>
                        <td className="cell-pdf">
                          <button
                            type="button"
                            className="grid-student-pdf-btn"
                            title={`Download ${fullName}'s Score Report PDF`}
                            onClick={() => handleExportSingleStudentPdf(stu)}
                          >
                            📄 PDF
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MasterScoreSheet;