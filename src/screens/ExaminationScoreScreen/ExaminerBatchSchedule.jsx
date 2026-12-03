/**
 * @file ExaminerBatchSchedule.jsx
 * @description Admin & Faculty schedule controller grouped by Course -> Section/Category -> Subject.
 * Includes automatic fallback grouping so all active subjects render even if a section_key is unmapped.
 * Uses `ExaminerBatchSchedule.css` exclusively (zero inline CSS).
 */

import React, { useState, useMemo } from 'react';
import { findScheduleForSubject } from './ExaminationHelpers';
import './ExaminerBatchSchedule.css';

const ExaminerBatchSchedule = ({
  currentUser,
  courses = [],
  sectionsByTrack = {},
  subjectsByTrack = {},
  selectedDate,
  setSelectedDate,
  selectedBatch,
  setSelectedBatch,
  availableBatches = ['ALL'],
  schedules = [],
  loadingData,
  authorizedApiFetch,
  onRefreshSchedules,
}) => {
  const [selectedCourseTrack, setSelectedCourseTrack] = useState('ALL');
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [togglingSubjectKey, setTogglingSubjectKey] = useState('');

  // Collect distinct semesters across the selected course(s)
  const availableSemesters = useMemo(() => {
    const semSet = new Set();
    const targetTracks =
      selectedCourseTrack === 'ALL'
        ? courses.map((c) => c.track_key)
        : [selectedCourseTrack];

    targetTracks.forEach((trackKey) => {
      (subjectsByTrack[trackKey] || []).forEach((sub) => {
        if (sub.semester) semSet.add(sub.semester);
      });
    });

    return Array.from(semSet);
  }, [courses, subjectsByTrack, selectedCourseTrack]);

  // Group Course -> Section/Category -> Subjects (with fallback for unmapped section_keys)
  const groupedCourses = useMemo(() => {
    const coursesToRender =
      selectedCourseTrack === 'ALL'
        ? courses
        : courses.filter((c) => c.track_key === selectedCourseTrack);

    return coursesToRender
      .map((course) => {
        const trackSections = sectionsByTrack[course.track_key] || [];
        const trackSubjects = subjectsByTrack[course.track_key] || [];
        const knownSectionKeys = new Set(trackSections.map((s) => s.section_key));

        const filterAndMapSubject = (sub) => {
          if (selectedSemester !== 'ALL' && sub.semester !== selectedSemester) {
            return null;
          }
          const sched = findScheduleForSubject(schedules, sub, selectedBatch);
          return {
            ...sub,
            isEnabled: Boolean(sched?.is_enabled),
            scheduleRow: sched,
          };
        };

        const groupedSections = trackSections
          .map((sec) => ({
            ...sec,
            items: trackSubjects
              .filter((sub) => sub.section_key === sec.section_key)
              .map(filterAndMapSubject)
              .filter(Boolean),
          }))
          .filter((sec) => sec.items.length > 0);

        // Fallback bucket so subjects with unmapped/missing section_keys are never dropped
        const unmappedSubjects = trackSubjects
          .filter((sub) => !knownSectionKeys.has(sub.section_key))
          .map(filterAndMapSubject)
          .filter(Boolean);

        if (unmappedSubjects.length > 0) {
          groupedSections.push({
            section_key: 'general_other',
            badge_code: 'GEN',
            label: 'General / Additional Subjects',
            telugu_label: '',
            items: unmappedSubjects,
          });
        }

        const totalCourseExams = groupedSections.reduce(
          (sum, sec) => sum + sec.items.length,
          0
        );

        return {
          ...course,
          sections: groupedSections,
          totalCourseExams,
        };
      })
      .filter((cg) => cg.sections.length > 0);
  }, [
    courses,
    sectionsByTrack,
    subjectsByTrack,
    selectedCourseTrack,
    selectedSemester,
    schedules,
    selectedBatch,
  ]);

  const handleToggleExam = async (subjectRecord) => {
    const nextEnabled = !subjectRecord.isEnabled;
    setTogglingSubjectKey(subjectRecord.subject_key);

    try {
      const response = await authorizedApiFetch('/api/exams/schedule/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batch: selectedBatch || 'ALL',
          subject: subjectRecord.subject_name,
          examDate: selectedDate,
          isEnabled: nextEnabled,
          enabledBy: currentUser?.email || currentUser?.full_name || 'Staff',
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update exam schedule');
      }

      await onRefreshSchedules();
    } catch (err) {
      console.error('Error toggling exam schedule:', err);
      alert(err.message || 'Unable to update exam schedule.');
    } finally {
      setTogglingSubjectKey('');
    }
  };

  return (
    <div className="live-exam-portal-card">
      {/* Header & Filter Controls */}
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">EXAMINER BATCH SCHEDULE CONTROL</span>
          <h3>Enable / Disable Exams for Today ({selectedDate})</h3>
        </div>

        <div className="examiner-schedule-filters-row">
          <div className="exam-schedule-batch-picker">
            <label htmlFor="exam-sched-date">Date:</label>
            <input
              id="exam-sched-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <div className="exam-schedule-batch-picker">
            <label htmlFor="exam-sched-course">Course:</label>
            <select
              id="exam-sched-course"
              value={selectedCourseTrack}
              onChange={(e) => {
                setSelectedCourseTrack(e.target.value);
                setSelectedSemester('ALL');
              }}
            >
              <option value="ALL">ALL COURSES</option>
              {courses.map((c) => (
                <option key={c.track_key} value={c.track_key}>
                  {c.course_name}
                </option>
              ))}
            </select>
          </div>

          <div className="exam-schedule-batch-picker">
            <label htmlFor="exam-sched-sem">Year / Sem:</label>
            <select
              id="exam-sched-sem"
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
            >
              <option value="ALL">ALL SEMESTERS</option>
              {availableSemesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </div>

          <div className="exam-schedule-batch-picker">
            <label htmlFor="exam-sched-batch">Target Batch:</label>
            <select
              id="exam-sched-batch"
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
            >
              {availableBatches.map((b) => (
                <option key={b} value={b}>
                  {b === 'ALL' ? 'ALL BATCHES' : b}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loadingData && (
        <div className="exam-schedule-notice">
          Refreshing exam schedule status from PostgreSQL...
        </div>
      )}

      {/* Course -> Category / Year-Sem -> Exam Rows */}
      {groupedCourses.length === 0 ? (
        <div className="exam-empty-box">
          No subjects match the selected Course or Semester filter.
        </div>
      ) : (
        <div className="exam-course-groups-wrapper">
          {groupedCourses.map((courseGroup) => (
            <div
              key={courseGroup.track_key}
              className={`exam-course-group-box track-${courseGroup.track_key}`}
            >
              {/* Outer Course Box Header */}
              <div className="exam-course-group-header">
                <div className="exam-course-header-left">
                  <span className="exam-course-pill">{courseGroup.course_name}</span>
                  <span className="exam-course-sub">
                    {courseGroup.subtitle || courseGroup.title}
                  </span>
                </div>

                <span className="exam-course-total-pill">
                  {courseGroup.totalCourseExams}{' '}
                  {courseGroup.totalCourseExams === 1 ? 'Subject' : 'Subjects'}
                </span>
              </div>

              {/* Inner Section / Category Boxes */}
              <div className="exam-sections-boxes-grid">
                {courseGroup.sections.map((sec) => (
                  <div
                    key={sec.section_key}
                    className={`exam-year-sem-box sem-${sec.section_key}`}
                  >
                    <div className="exam-year-sem-box-header">
                      <div className="exam-year-sem-title-left">
                        <span className="exam-year-sem-badge">{sec.badge_code}</span>
                        <div>
                          <h4>{sec.label}</h4>
                          {sec.telugu_label && (
                            <span className="exam-year-sem-telugu">{sec.telugu_label}</span>
                          )}
                        </div>
                      </div>

                      <span className="exam-year-sem-count">
                        {sec.items.length} {sec.items.length === 1 ? 'Exam' : 'Exams'}
                      </span>
                    </div>

                    <div className="exam-schedule-list">
                      {sec.items.map((exam) => {
                        const isBusy = togglingSubjectKey === exam.subject_key;
                        return (
                          <div
                            key={exam.subject_key}
                            className={`exam-schedule-row ${
                              exam.isEnabled ? 'exam-schedule-row--enabled' : ''
                            }`}
                          >
                            <div>
                              <div className="exam-subject-title-line">
                                <strong>{String(exam.subject_name || '').toUpperCase()}</strong>
                                <span className="exam-inline-tag">{exam.semester}</span>
                                {exam.credit_hours && (
                                  <span className="exam-inline-tag">
                                    {exam.credit_hours} Credits
                                  </span>
                                )}
                              </div>
                              <span className="exam-schedule-meta">
                                Course: <strong>{courseGroup.course_name}</strong> • Category:{' '}
                                <strong>{sec.label}</strong> • Batch:{' '}
                                <strong>
                                  {selectedBatch === 'ALL' ? 'ALL BATCHES' : selectedBatch}
                                </strong>{' '}
                                • Date: {selectedDate}
                              </span>
                            </div>

                            <div className="exam-schedule-actions">
                              <span
                                className={`exam-status-chip ${
                                  exam.isEnabled
                                    ? 'exam-status-chip--open'
                                    : 'exam-status-chip--locked'
                                }`}
                              >
                                {exam.isEnabled ? '✓ Enabled Today' : '🔒 Not Enabled Today'}
                              </span>

                              <button
                                type="button"
                                disabled={isBusy}
                                className={`exam-toggle-btn ${
                                  exam.isEnabled
                                    ? 'exam-toggle-btn--disable'
                                    : 'exam-toggle-btn--enable'
                                }`}
                                onClick={() => handleToggleExam(exam)}
                              >
                                {isBusy
                                  ? 'Saving...'
                                  : exam.isEnabled
                                    ? 'Disable'
                                    : 'Enable for Today'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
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
};

export default ExaminerBatchSchedule;