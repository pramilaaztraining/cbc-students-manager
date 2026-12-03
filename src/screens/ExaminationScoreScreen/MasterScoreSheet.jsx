/**
 * @file MasterScoreSheet.jsx
 * @description Dynamic Master Score Sheet (Staff) & Personal Score Report (Student)
 * using `MasterScoreSheet.css` exclusively (zero inline CSS).
 */

import React, { useState, useMemo } from 'react';
import {
  calculatePercentage,
  findSubmissionForSubject,
  formatStudentFullName,
} from './ExaminationHelpers';
import './MasterScoreSheet.css';

const MasterScoreSheet = ({
  isStaff,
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
  const [searchText, setSearchText] = useState('');

  const targetStudents = useMemo(() => {
    if (!isStaff) {
      return studentProfile ? [studentProfile] : [];
    }

    const q = searchText.trim().toLowerCase();
    return students.filter((stu) => {
      if (batchFilter !== 'ALL' && String(stu.batch || '').trim() !== batchFilter) {
        return false;
      }
      if (q) {
        const name = formatStudentFullName(stu).toLowerCase();
        const email = String(stu.email || '').toLowerCase();
        const idStr = String(stu.id || '');
        return name.includes(q) || email.includes(q) || idStr.includes(q);
      }
      return true;
    });
  }, [isStaff, studentProfile, students, batchFilter, searchText]);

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
      ...subjects.map((s) => s.subject_name),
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
    <div className="summary-section">
      {/* Header & Controls */}
      <div className="summary-header-wrapper">
        <h3 className="summary-section-title">
          {activeCourse?.title || 'Master Score Sheet'} ({subjects.length} Subjects)
        </h3>

        <div className="summary-controls-group">
          {isStaff && (
            <>
              <select
                className="grid-batch-select"
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
              >
                {availableBatches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ALL' ? 'All Batches' : b}
                  </option>
                ))}
              </select>

              <input
                type="text"
                className="grid-search-input"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search student name, email, or ID..."
              />
            </>
          )}

          <span className="records-count-badge">
            {targetStudents.length} Student{targetStudents.length === 1 ? '' : 's'}
          </span>

          <button
            type="button"
            className="toggle-tab-btn active"
            onClick={onRefresh}
            disabled={loadingData}
          >
            {loadingData ? 'Refreshing...' : 'Refresh'}
          </button>

          <button
            type="button"
            className="pdf-download-btn"
            onClick={handleExportCsv}
            disabled={targetStudents.length === 0}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Spreadsheet Matrix Table */}
      <div className="summary-table-container">
        <div className="table-wrapper">
          <table className="summary-table spreadsheet-layout">
            <thead>
              <tr>
                <th className="yellow-header">ID</th>
                <th className="yellow-header">Student Name</th>
                {subjects.map((sub) => (
                  <th key={sub.subject_key} className="subject-th yellow-header">
                    <div>{sub.subject_name}</div>
                    <div className="subject-th-sem">{sub.semester}</div>
                  </th>
                ))}
                <th className="subject-th yellow-header">Total</th>
              </tr>
            </thead>

            <tbody>
              {targetStudents.length === 0 ? (
                <tr>
                  <td colSpan={subjects.length + 3} className="no-data">
                    No student records found for the selected filter.
                  </td>
                </tr>
              ) : (
                targetStudents.map((stu) => {
                  const stuSubs = submissionsByStudentId[String(stu.id)] || [];
                  let totalScored = 0;
                  let totalMax = 0;

                  return (
                    <tr key={stu.id}>
                      <td>{stu.id}</td>
                      <td>
                        <strong>{formatStudentFullName(stu)}</strong>
                        <div className="sheet-student-course-tag">
                          {stu.batch || 'No Batch'} • {stu.course || 'BTC'}
                        </div>
                      </td>

                      {subjects.map((sub) => {
                        const match = findSubmissionForSubject(stuSubs, sub);
                        if (match) {
                          totalScored += Number(match.score) || 0;
                          totalMax += Number(match.total_marks) || 0;
                        }

                        return (
                          <td key={sub.subject_key}>
                            <span
                              className={`spreadsheet-readonly-score ${
                                match ? 'spreadsheet-readonly-score--attempted' : ''
                              }`}
                            >
                              {match ? `${match.score}/${match.total_marks}` : '-'}
                            </span>
                          </td>
                        );
                      })}

                      <td>
                        <span
                          className={`spreadsheet-readonly-score ${
                            totalMax > 0 ? 'spreadsheet-readonly-score--attempted' : ''
                          }`}
                        >
                          {totalMax > 0
                            ? `${totalScored}/${totalMax} (${calculatePercentage(
                                totalScored,
                                totalMax
                              )}%)`
                            : '0/0'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Banner */}
        <div className="summary-footer-banner">
          <span className="footer-banner-label">
            Active Track: {activeCourse?.title || 'Curriculum'}
          </span>
          <span className="footer-banner-badge">
            {subjects.length} Subjects • {targetStudents.length} Records
          </span>
        </div>
      </div>
    </div>
  );
};

export default MasterScoreSheet;