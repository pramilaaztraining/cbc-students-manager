import React, { useState, useMemo } from 'react';
import {
  STUDENT_COURSES,
  resolveCourseTrack,
} from '../AcademicEvaluations/SubjectCategories';
import {
  normalizeSubjectKey,
  normalizeNameKey,
  getStudentFullName,
  getStudentBatchLabel,
  getStudentCourseLabel,
  getSubjectsForTrack,
} from './ExaminationHelpers';
import './MasterScoreSheet.css';

const MasterScoreSheet = ({
  students,
  submittedScoresByStudent,
  studentBatchOptions,
  loading,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSheetBatch, setSelectedSheetBatch] = useState('ALL_GROUPED');
  const [selectedSheetCourse, setSelectedSheetCourse] = useState('BTC');

  const exportToPDF = () => {
    window.print();
  };

  const activeSheetSubjects = useMemo(() => {
    const track = resolveCourseTrack(selectedSheetCourse);
    return getSubjectsForTrack(track);
  }, [selectedSheetCourse]);

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const batchLabel = getStudentBatchLabel(student);
      if (selectedSheetBatch !== 'ALL_GROUPED' && batchLabel !== selectedSheetBatch) {
        return false;
      }

      const studentCourseLabel = getStudentCourseLabel(student);
      if (
        selectedSheetCourse &&
        studentCourseLabel !== 'Not Assigned' &&
        resolveCourseTrack(studentCourseLabel) !== resolveCourseTrack(selectedSheetCourse)
      ) {
        return false;
      }

      const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase();
      const place = (student.district || student.place || '').toLowerCase();
      const batchLower = batchLabel.toLowerCase();
      const courseLower = studentCourseLabel.toLowerCase();
      const query = searchTerm.toLowerCase();
      return (
        fullName.includes(query) ||
        place.includes(query) ||
        batchLower.includes(query) ||
        courseLower.includes(query) ||
        String(student.id).includes(query)
      );
    });
  }, [students, selectedSheetBatch, selectedSheetCourse, searchTerm]);

  const groupedStudentsByBatch = useMemo(() => {
    const groupsMap = {};
    filteredStudents.forEach((student) => {
      const batchLabel = getStudentBatchLabel(student);
      if (!groupsMap[batchLabel]) {
        groupsMap[batchLabel] = [];
      }
      groupsMap[batchLabel].push(student);
    });

    return Object.entries(groupsMap)
      .sort(([batchA], [batchB]) =>
        batchA.localeCompare(batchB, undefined, { numeric: true, sensitivity: 'base' })
      )
      .map(([batchName, batchStudents]) => {
        const distinctCourses = Array.from(
          new Set(
            batchStudents
              .map((s) => getStudentCourseLabel(s))
              .filter((c) => c && c !== 'Not Assigned')
          )
        );
        return {
          batchName,
          courseSummary: distinctCourses.join(', '),
          students: batchStudents,
        };
      });
  }, [filteredStudents]);

  return (
    <div className="summary-section">
      <div className="summary-header-wrapper">
        <h3 className="summary-section-title">
          Examination Score Sheet (Batch &amp; Course-Wise)
        </h3>

        <div className="summary-controls-group">
          <select
            aria-label="Filter by Course Curriculum"
            value={selectedSheetCourse}
            onChange={(e) => setSelectedSheetCourse(e.target.value)}
            className="grid-batch-select"
          >
            {STUDENT_COURSES.map((c) => (
              <option key={c} value={c}>
                Course: {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Batch"
            value={selectedSheetBatch}
            onChange={(e) => setSelectedSheetBatch(e.target.value)}
            className="grid-batch-select"
          >
            <option value="ALL_GROUPED">All Batches (Batch-Wise)</option>
            {studentBatchOptions.map((batchName) => (
              <option key={batchName} value={batchName}>
                {batchName}
              </option>
            ))}
          </select>

          <input
            type="text"
            placeholder="Search by name, district, batch, course, ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="grid-search-input"
          />
          <span className="records-count-badge">Records: {filteredStudents.length}</span>
          <button type="button" onClick={exportToPDF} className="pdf-download-btn">
            📥 Download PDF
          </button>
        </div>
      </div>

      {loading ? (
        <p className="loading-text">Loading batch-wise examination score sheet...</p>
      ) : (
        <div className="summary-table-container">
          <div className="table-wrapper">
            <table className="summary-table spreadsheet-layout">
              <thead>
                <tr>
                  <th className="yellow-header" style={{ width: '50px', textAlign: 'center' }}>
                    Sno
                  </th>
                  <th className="yellow-header" style={{ width: '190px' }}>
                    Name / District / Course
                  </th>
                  {activeSheetSubjects.map((sub) => (
                    <th key={sub.id} className="yellow-header subject-th" title={sub.semester}>
                      <div>{sub.label}</div>
                      <div className="subject-th-sem">{sub.semester}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groupedStudentsByBatch.length > 0 ? (
                  groupedStudentsByBatch.map((group) => (
                    <React.Fragment key={group.batchName}>
                      <tr className="batch-group-header-row">
                        <td colSpan={activeSheetSubjects.length + 2}>
                          <div className="batch-group-header-inner">
                            <span>
                              📚 {group.batchName}
                              {group.courseSummary ? ` · 🎓 ${group.courseSummary}` : ''}
                            </span>
                            <span className="batch-group-count">
                              {group.students.length}{' '}
                              {group.students.length === 1 ? 'Student' : 'Students'}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.students.map((student, index) => {
                        const idScores =
                          submittedScoresByStudent[`id:${String(student.id).trim()}`] || {};
                        const fullName = getStudentFullName(student);
                        const nameScores =
                          submittedScoresByStudent[`name:${normalizeNameKey(fullName)}`] || {};
                        const studentAttemptedScores = { ...nameScores, ...idScores };

                        const displayName = `${student.first_name || ''} ${
                          student.last_name || ''
                        }`.toUpperCase();
                        const placeName = student.district || student.place || 'NELLORE';
                        const courseName = getStudentCourseLabel(student);

                        return (
                          <tr key={student.id}>
                            <td style={{ textAlign: 'center', fontWeight: '600' }}>
                              {index + 1}
                            </td>
                            <td style={{ fontWeight: '600' }}>
                              <div>
                                {displayName} ({placeName})
                              </div>
                              {courseName !== 'Not Assigned' && (
                                <div className="sheet-student-course-tag">
                                  🎓 {courseName}
                                </div>
                              )}
                            </td>
                            {activeSheetSubjects.map((sub) => {
                              const normSubj = normalizeSubjectKey(sub.label);
                              const hasAttempted = Object.prototype.hasOwnProperty.call(
                                studentAttemptedScores,
                                normSubj
                              );
                              const displayScore = hasAttempted
                                ? studentAttemptedScores[normSubj]
                                : '';

                              return (
                                <td key={sub.id} style={{ textAlign: 'center' }}>
                                  <input
                                    type="text"
                                    value={displayScore}
                                    readOnly
                                    disabled
                                    aria-readonly="true"
                                    title={
                                      hasAttempted
                                        ? `${sub.label} Score: ${displayScore} (Read-only)`
                                        : `${sub.label} not yet attempted`
                                    }
                                    className={`spreadsheet-readonly-score ${
                                      hasAttempted
                                        ? 'spreadsheet-readonly-score--attempted'
                                        : ''
                                    }`}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))
                ) : (
                  <tr>
                    <td colSpan={activeSheetSubjects.length + 2} className="no-data">
                      No student records found matching your batch, course, or search filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="summary-footer-banner">
            <span className="footer-banner-label">
              👥 Total Students ({groupedStudentsByBatch.length}{' '}
              {groupedStudentsByBatch.length === 1 ? 'Batch' : 'Batches'}):
            </span>
            <span className="footer-banner-badge">✨ {filteredStudents.length} Students</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterScoreSheet;