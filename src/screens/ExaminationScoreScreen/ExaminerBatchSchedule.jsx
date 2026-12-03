/**
 * @file ExaminerBatchSchedule.jsx
 * @description Admin & Faculty schedule controller grouped by Course -> Section/Category -> Subject.
 * Blocks enabling exams before 7:00 AM or after 10:00 PM IST with both a browser alert and
 * an inline alert banner, and omits redundant semester tags when already shown in the section header.
 * Uses `ExaminerBatchSchedule.css` exclusively (zero inline CSS).
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  findScheduleForSubject,
  getExamWindowStatus,
  validateCanEnableExam,
} from './ExaminationHelpers';
import './ExaminerBatchSchedule.css';

const isRedundantSemesterLabel = (semesterLabel, sectionLabel) => {
  if (!semesterLabel || !sectionLabel) return false;
  const normSem = semesterLabel.toLowerCase().replace(/[•—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  const normSec = sectionLabel.toLowerCase().replace(/[•—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  return normSem === normSec || normSec.includes(normSem);
};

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
  const [scheduleAlert, setScheduleAlert] = useState('');
  const [now, setNow] = useState(() => new Date());

  // Refresh clock every 30s so status chips and schedule lock update automatically
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Clear stale alert banner when date or batch changes
  useEffect(() => {
    setScheduleAlert('');
  }, [selectedDate, selectedBatch]);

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

  const enableValidation = useMemo(
    () => validateCanEnableExam(selectedDate, now),
    [selectedDate, now]
  );

  const handleToggleExam = async (subjectRecord) => {
    const nextEnabled = !subjectRecord.isEnabled;

    // Block enabling before 7:00 AM or after 10:00 PM (or on past dates)
    if (nextEnabled) {
      const check = validateCanEnableExam(selectedDate, new Date());
      if (!check.allowed) {
        const alertMsg = `${subjectRecord.subject_name}: ${check.message}`;
        setScheduleAlert(alertMsg);
        window.alert(alertMsg);
        return;
      }
    }

    setScheduleAlert('');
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
      const errMsg = err.message || 'Unable to update exam schedule.';
      setScheduleAlert(errMsg);
      window.alert(errMsg);
    } finally {
      setTogglingSubjectKey('');
    }
  };

  const batchDisplayLabel =
    selectedBatch === 'ALL' ? 'ALL BATCHES' : selectedBatch;

  return (
    <div className="live-exam-portal-card">
      {/* Header & Filter Controls */}
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">EXAMINER BATCH SCHEDULE CONTROL</span>
          <h3>
            Enable / Disable Exams for Today ({selectedDate}) • {batchDisplayLabel}
          </h3>
          <p className="exam-window-subnote">
            Active Student Exam Hours: <strong>7:00 AM – 10:00 PM</strong> (Enabling is locked before 7:00 AM and after 10:00 PM)
          </p>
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

      {/* Inline Alert Banner when schedule window is closed or user clicks Enable outside hours */}
      {(scheduleAlert || !enableValidation.allowed) && (
        <div className="exam-alert-banner" role="alert">
          <span className="exam-alert-banner-icon">⚠️</span>
          <div>
            <strong>Schedule Window Closed:</strong>{' '}
            {scheduleAlert || enableValidation.message}
          </div>
        </div>
      )}

      {loadingData && (
        <div className="exam-schedule-notice">
          Refreshing exam schedule status from PostgreSQL...
        </div>
      )}

      {/* Course -> Category / Year-Sem -> Clean Subject Rows */}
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
                        {sec.items.length} {sec.items.length === 1 ? 'Exam' : 'Exams'} •{' '}
                        {batchDisplayLabel} • {selectedDate}
                      </span>
                    </div>

                    <div className="exam-schedule-list">
                      {sec.items.map((exam) => {
                        const isBusy = togglingSubjectKey === exam.subject_key;
                        const windowStatus = getExamWindowStatus(
                          selectedDate,
                          exam.isEnabled,
                          now
                        );
                        const isEnableBlocked =
                          !exam.isEnabled && !enableValidation.allowed;
                        const showSemesterPill =
                          exam.semester &&
                          !isRedundantSemesterLabel(exam.semester, sec.label);

                        return (
                          <div
                            key={exam.subject_key}
                            className={`exam-schedule-row ${windowStatus.isOpen ? 'exam-schedule-row--enabled' : ''
                              }`}
                          >
                            <div className="exam-subject-title-line">
                              <strong>{String(exam.subject_name || '').toUpperCase()}</strong>
                              {showSemesterPill && (
                                <span className="exam-inline-tag">{exam.semester}</span>
                              )}
                              {exam.credit_hours && (
                                <span className="exam-inline-tag">
                                  {exam.credit_hours} Credits
                                </span>
                              )}
                            </div>

                            <div className="exam-schedule-actions">
                              <span
                                className={`exam-status-chip ${windowStatus.isOpen
                                    ? 'exam-status-chip--open'
                                    : exam.isEnabled
                                      ? 'exam-status-chip--expired'
                                      : 'exam-status-chip--locked'
                                  }`}
                              >
                                {windowStatus.badgeText}
                              </span>

                              <button
                                type="button"
                                disabled={isBusy}
                                aria-disabled={isEnableBlocked}
                                className={`exam-toggle-btn ${exam.isEnabled
                                    ? 'exam-toggle-btn--disable'
                                    : isEnableBlocked
                                      ? 'exam-toggle-btn--blocked'
                                      : 'exam-toggle-btn--enable'
                                  }`}
                                onClick={() => handleToggleExam(exam)}
                              >
                                {isBusy
                                  ? 'Saving...'
                                  : exam.isEnabled
                                    ? 'Disable'
                                    : isEnableBlocked
                                      ? 'Schedule Over'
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