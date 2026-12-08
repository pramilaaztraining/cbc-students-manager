/**
 * ============================================================================
 * @file MasterScoreSheet.jsx
 * @description Student & Staff Examination Score Report & Master Roster.
 *              - Students see their individual subject-by-subject scores grouped
 *                by Year & Semester, with one-click Answer Sheet PDF and Full
 *                Score Report PDF exports.
 *              - Admin & Faculty see the filterable Master Score Sheet roster
 *                across batches/semesters with Master Score Report PDF export.
 * ============================================================================
 */

import React, { useState, useMemo } from 'react';
import {
  calculatePercentage,
  findSubmissionForSubject,
  formatStudentFullName,
  isBtcCourse,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import {
  exportMasterScoreSheetPdf,
  exportStudentAnswerSheetPdf,
  exportStudentScoreReportPdf,
} from './ExamAnswerSheetPdf';
import './MasterScoreSheet.css';

export default function MasterScoreSheet({
  currentUser,
  studentProfile,
  courses = [],
  sectionsByTrack = {},
  subjectsByTrack = {},
  submissions = [],
  students = [],
  selectedCourseTrack = 'btc',
  onRefresh,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const [selectedSectionKey, setSelectedSectionKey] = useState('ALL');
  const [selectedBatchFilter, setSelectedBatchFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const effectiveTrackKey = useMemo(() => {
    if (!isStaff && studentProfile?.course && courses.length > 0) {
      return resolveCourseTrackKey(studentProfile.course, courses);
    }
    return String(selectedCourseTrack || courses[0]?.track_key || 'btc').toLowerCase();
  }, [isStaff, studentProfile?.course, courses, selectedCourseTrack]);

  const activeCourseObj = useMemo(() => {
    return (
      courses.find(
        (c) => String(c.track_key || '').toLowerCase() === effectiveTrackKey
      ) ||
      courses[0] ||
      null
    );
  }, [courses, effectiveTrackKey]);

  const courseDisplayName =
    (!isStaff && studentProfile?.course) ||
    activeCourseObj?.course_name ||
    effectiveTrackKey.toUpperCase();

  const showBatchColumn = isBtcCourse(courseDisplayName) || isBtcCourse(effectiveTrackKey);

  const trackSections = useMemo(() => {
    return Array.isArray(sectionsByTrack[effectiveTrackKey])
      ? sectionsByTrack[effectiveTrackKey]
      : [];
  }, [sectionsByTrack, effectiveTrackKey]);

  const trackSubjects = useMemo(() => {
    return Array.isArray(subjectsByTrack[effectiveTrackKey])
      ? subjectsByTrack[effectiveTrackKey]
      : [];
  }, [subjectsByTrack, effectiveTrackKey]);

  const filteredSubjects = useMemo(() => {
    if (selectedSectionKey === 'ALL') return trackSubjects;
    return trackSubjects.filter((s) => s.section_key === selectedSectionKey);
  }, [trackSubjects, selectedSectionKey]);

  const selectedSemesterLabel = useMemo(() => {
    if (selectedSectionKey === 'ALL') return 'All Semesters & Years';
    const matched = trackSections.find((sec) => sec.section_key === selectedSectionKey);
    return matched?.label || selectedSectionKey;
  }, [selectedSectionKey, trackSections]);

  // Individual Student Grouped Score Breakdown
  const studentReportData = useMemo(() => {
    const studentSubs = submissions.filter((sub) => {
      if (
        studentProfile?.id &&
        sub.student_id &&
        Number(sub.student_id) === Number(studentProfile.id)
      ) {
        return true;
      }
      const targetEmail = (
        studentProfile?.email ||
        currentUser?.email ||
        ''
      )
        .trim()
        .toLowerCase();
      return (
        targetEmail &&
        sub.email &&
        String(sub.email).trim().toLowerCase() === targetEmail
      );
    });

    let earnedTotal = 0;
    let maxTotal = 0;

    const sectionMap = new Map();
    trackSections.forEach((sec) => {
      sectionMap.set(sec.section_key, {
        semCode: sec.badge_code || String(sec.section_key || 'SEM').toUpperCase(),
        semLabel: sec.label || sec.section_key,
        items: [],
      });
    });

    filteredSubjects.forEach((sub) => {
      const secKey = sub.section_key || 'general';
      if (!sectionMap.has(secKey)) {
        sectionMap.set(secKey, {
          semCode: sub.section_badge || 'SEM',
          semLabel: sub.section_label || sub.semester || 'Subjects',
          items: [],
        });
      }

      const matchedSub = findSubmissionForSubject(studentSubs, sub);
      if (!matchedSub) {
        sectionMap.get(secKey).items.push({
          subjectName: sub.subject_name,
          credits: sub.credit_hours || '—',
          score: null,
          totalMarks: null,
          percentage: null,
          status: 'Not Attempted',
          submission: null,
        });
      } else {
        const sVal = Number(matchedSub.score) || 0;
        const tVal = Number(matchedSub.total_marks) || 0;
        const pct = calculatePercentage(sVal, tVal);
        earnedTotal += sVal;
        maxTotal += tVal;

        sectionMap.get(secKey).items.push({
          subjectName: sub.subject_name,
          credits: sub.credit_hours || '—',
          score: sVal,
          totalMarks: tVal,
          percentage: pct,
          status: pct >= 40 ? 'PASS' : 'NEEDS REVIEW',
          submission: matchedSub,
        });
      }
    });

    const groupedReport = Array.from(sectionMap.values()).filter(
      (grp) => grp.items.length > 0
    );

    return {
      groupedReport,
      earnedTotal,
      maxTotal,
      overallPercentage: maxTotal > 0 ? Math.round((earnedTotal / maxTotal) * 100) : 0,
    };
  }, [submissions, studentProfile, currentUser, trackSections, filteredSubjects]);

  // Staff Master Roster Records
  const masterRosterData = useMemo(() => {
    if (!isStaff) return { subjectsWithMeta: [], records: [], batches: ['ALL'] };

    const secLookup = new Map(
      trackSections.map((sec) => [sec.section_key, sec])
    );

    const subjectsWithMeta = filteredSubjects.map((sub) => {
      const sec = secLookup.get(sub.section_key);
      return {
        ...sub,
        _semCode: sec?.badge_code || 'SEM',
        _semLabel: sec?.label || sub.semester || 'General',
      };
    });

    const courseStudents = students.filter((stu) => {
      const stuTrack = resolveCourseTrackKey(stu.course, courses);
      if (stuTrack !== effectiveTrackKey) return false;
      if (
        activeCourseObj &&
        activeCourseObj.course_name &&
        stu.course &&
        String(stu.course).trim().toLowerCase() !==
          String(activeCourseObj.course_name).trim().toLowerCase() &&
        ['dth_bth', 'mdiv_mth'].includes(effectiveTrackKey)
      ) {
        return false;
      }
      return true;
    });

    const batchSet = new Set(['ALL']);
    courseStudents.forEach((stu) => {
      if (stu.batch && String(stu.batch).trim()) {
        batchSet.add(String(stu.batch).trim());
      }
    });

    const query = searchTerm.trim().toLowerCase();

    const records = courseStudents
      .filter((stu) => {
        if (
          showBatchColumn &&
          selectedBatchFilter !== 'ALL' &&
          String(stu.batch || '').trim() !== selectedBatchFilter
        ) {
          return false;
        }
        if (query) {
          const fullName = formatStudentFullName(stu).toLowerCase();
          const email = String(stu.email || '').toLowerCase();
          const roll = String(stu.roll_number || stu.student_id || '').toLowerCase();
          if (
            !fullName.includes(query) &&
            !email.includes(query) &&
            !roll.includes(query)
          ) {
            return false;
          }
        }
        return true;
      })
      .map((stu) => {
        const stuEmail = String(stu.email || '').trim().toLowerCase();
        const stuSubs = submissions.filter(
          (sub) =>
            (stu.id && sub.student_id && Number(sub.student_id) === Number(stu.id)) ||
            (stuEmail &&
              sub.email &&
              String(sub.email).trim().toLowerCase() === stuEmail)
        );

        let earned = 0;
        let max = 0;
        let attemptedCount = 0;

        const subjectScores = subjectsWithMeta.map((sub) => {
          const matched = findSubmissionForSubject(stuSubs, sub);
          if (!matched) {
            return { attempted: false, scoreText: '—', submission: null };
          }
          const sVal = Number(matched.score) || 0;
          const tVal = Number(matched.total_marks) || 0;
          earned += sVal;
          max += tVal;
          attemptedCount += 1;
          return {
            attempted: true,
            scoreText: `${sVal}/${tVal}`,
            percentage: calculatePercentage(sVal, tVal),
            submission: matched,
          };
        });

        return {
          id: stu.id || stuEmail || formatStudentFullName(stu),
          studentName: formatStudentFullName(stu) || 'Student',
          email: stu.email || '—',
          batch: stu.batch || '—',
          subjectScores,
          attemptedCount,
          earned,
          max,
          overallPct: max > 0 ? Math.round((earned / max) * 100) : null,
        };
      });

    return {
      subjectsWithMeta,
      records,
      batches: Array.from(batchSet),
    };
  }, [
    isStaff,
    trackSections,
    filteredSubjects,
    students,
    courses,
    effectiveTrackKey,
    activeCourseObj,
    searchTerm,
    showBatchColumn,
    selectedBatchFilter,
    submissions,
  ]);

  const studentDisplayName =
    formatStudentFullName(studentProfile) ||
    currentUser?.full_name ||
    currentUser?.email ||
    'Student';

  return (
    <div className="master-score-card">
      <div className="master-score-header">
        <div>
          <span className="master-score-eyebrow">
            {isStaff
              ? 'ACADEMIC EXAMINATION ROSTER & SCORE REPORTS'
              : 'OFFICIAL STUDENT ACADEMIC SCORE REPORT'}
          </span>
          <h3>
            {courseDisplayName} —{' '}
            {isStaff ? 'Master Score Sheet' : `${studentDisplayName}'s Exam Scores`}
          </h3>
        </div>

        <div className="master-score-actions">
          {trackSections.length > 0 && (
            <div className="master-filter-group">
              <label htmlFor="score-sem-filter">Year / Sem:</label>
              <select
                id="score-sem-filter"
                value={selectedSectionKey}
                onChange={(e) => setSelectedSectionKey(e.target.value)}
              >
                <option value="ALL">ALL SEMESTERS</option>
                {trackSections.map((sec) => (
                  <option key={sec.section_key} value={sec.section_key}>
                    {sec.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isStaff && showBatchColumn && (
            <div className="master-filter-group">
              <label htmlFor="score-batch-filter">Batch:</label>
              <select
                id="score-batch-filter"
                value={selectedBatchFilter}
                onChange={(e) => setSelectedBatchFilter(e.target.value)}
              >
                {masterRosterData.batches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ALL' ? 'ALL BATCHES' : b}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isStaff && (
            <input
              type="search"
              className="master-search-input"
              placeholder="Search student name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          )}

          {onRefresh && (
            <button
              type="button"
              className="master-refresh-btn"
              onClick={onRefresh}
            >
              ↻ Refresh
            </button>
          )}

          {isStaff ? (
            <button
              type="button"
              className="master-pdf-btn"
              disabled={masterRosterData.records.length === 0}
              onClick={() =>
                exportMasterScoreSheetPdf({
                  courseName: courseDisplayName,
                  semesterFilterLabel: selectedSemesterLabel,
                  subjects: masterRosterData.subjectsWithMeta,
                  records: masterRosterData.records,
                })
              }
            >
              📄 Download Master Score PDF
            </button>
          ) : (
            <button
              type="button"
              className="master-pdf-btn"
              onClick={() =>
                exportStudentScoreReportPdf({
                  studentName: studentDisplayName,
                  email: studentProfile?.email || currentUser?.email || '',
                  batch: showBatchColumn ? studentProfile?.batch || '' : '',
                  courseName: courseDisplayName,
                  semesterFilterLabel: selectedSemesterLabel,
                  groupedReport: studentReportData.groupedReport,
                  earnedTotal: studentReportData.earnedTotal,
                  maxTotal: studentReportData.maxTotal,
                })
              }
            >
              📄 Download Full Score Report PDF
            </button>
          )}
        </div>
      </div>

      {/* Individual Student View */}
      {!isStaff ? (
        <div className="student-score-sections">
          <div className="student-score-summary-bar">
            <span>
              <strong>Student:</strong> {studentDisplayName}
            </span>
            {showBatchColumn && studentProfile?.batch && (
              <span>
                <strong>Batch:</strong> {studentProfile.batch}
              </span>
            )}
            <span>
              <strong>Grand Total:</strong>{' '}
              {studentReportData.maxTotal > 0
                ? `${studentReportData.earnedTotal} / ${studentReportData.maxTotal} (${studentReportData.overallPercentage}%)`
                : 'No exams attempted yet'}
            </span>
          </div>

          {studentReportData.groupedReport.length === 0 ? (
            <div className="exam-empty-box">
              No subjects found for {courseDisplayName}.
            </div>
          ) : (
            studentReportData.groupedReport.map((grp) => (
              <div key={`${grp.semCode}-${grp.semLabel}`} className="score-sem-group">
                <div className="score-sem-group-header">
                  <span className="score-sem-badge">{grp.semCode}</span>
                  <h4>{grp.semLabel}</h4>
                </div>

                <div className="master-table-wrap">
                  <table className="master-score-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Subject</th>
                        <th>Credits</th>
                        <th>Marks</th>
                        <th>Percentage</th>
                        <th>Status</th>
                        <th>Answer Sheet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grp.items.map((item, idx) => (
                        <tr key={item.subjectName}>
                          <td>{idx + 1}</td>
                          <td>
                            <strong>{item.subjectName}</strong>
                          </td>
                          <td>{item.credits}</td>
                          <td>
                            {item.score !== null
                              ? `${item.score} / ${item.totalMarks}`
                              : '—'}
                          </td>
                          <td>
                            {item.percentage !== null ? `${item.percentage}%` : '—'}
                          </td>
                          <td>
                            <span
                              className={`score-status-pill ${
                                item.score === null
                                  ? 'pending'
                                  : item.percentage >= 40
                                    ? 'pass'
                                    : 'review'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td>
                            {item.submission ? (
                              <button
                                type="button"
                                className="live-exam-pdf-btn"
                                onClick={() =>
                                  exportStudentAnswerSheetPdf({
                                    studentName: studentDisplayName,
                                    email:
                                      studentProfile?.email ||
                                      currentUser?.email ||
                                      '',
                                    batch: showBatchColumn
                                      ? studentProfile?.batch || ''
                                      : '',
                                    course: courseDisplayName,
                                    subject: item.subjectName,
                                    examDate:
                                      item.submission.exam_date ||
                                      new Date().toISOString().slice(0, 10),
                                    score: item.score,
                                    totalMarks: item.totalMarks,
                                    breakdown: Array.isArray(
                                      item.submission.answers_breakdown
                                    )
                                      ? item.submission.answers_breakdown
                                      : [],
                                  })
                                }
                              >
                                📄 Answer Sheet
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Staff Master Roster View */
        <div className="master-table-wrap">
          {masterRosterData.records.length === 0 ? (
            <div className="exam-empty-box">
              No student records match the selected course, batch, or search filter.
            </div>
          ) : (
            <table className="master-score-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student Name</th>
                  {showBatchColumn && <th>Batch</th>}
                  <th>Email</th>
                  {masterRosterData.subjectsWithMeta.map((sub) => (
                    <th key={sub.subject_key || sub.subject_name}>
                      {sub.subject_name}
                    </th>
                  ))}
                  <th>Total</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>
                {masterRosterData.records.map((rec, idx) => (
                  <tr key={rec.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{rec.studentName}</strong>
                    </td>
                    {showBatchColumn && <td>{rec.batch}</td>}
                    <td>{rec.email}</td>
                    {rec.subjectScores.map((sc, sIdx) => (
                      <td key={sIdx}>
                        {sc.attempted ? (
                          <span className="score-cell-value">{sc.scoreText}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                    ))}
                    <td>
                      <strong>
                        {rec.max > 0 ? `${rec.earned}/${rec.max}` : '—'}
                      </strong>
                    </td>
                    <td>
                      {rec.overallPct !== null ? `${rec.overallPct}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}