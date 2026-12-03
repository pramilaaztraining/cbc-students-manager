import React, { useState, useMemo } from 'react';
import {
  STUDENT_COURSES,
  resolveCourseTrack,
  getSectionsForCourse,
} from '../AcademicEvaluations/SubjectCategories';
import { normalizeSubjectKey, getSubjectsForTrack } from './ExaminationHelpers';
import './ExaminerBatchSchedule.css';

const COURSE_BUCKETS = [
  {
    key: 'BTC',
    title: 'BTC (Bible Training Certificate)',
    subtitle: '1-Year Certificate • Semester 1 & Semester 2',
    track: 'BTC',
  },
  {
    key: 'DTH_BTH',
    title: 'D.Th & B.Th',
    subtitle: '2-Year Program • Year 1 & Year 2 (First & Second Semester)',
    track: 'DTH_BTH',
  },
  {
    key: 'MDIV_MTH',
    title: 'M.Div \\ M.Min & M.Th',
    subtitle: '2-Year Master Program • Year 1 & Year 2 (First & Second Semester)',
    track: 'MDIV_MTH',
  },
];

const ExaminerBatchSchedule = ({
  todayLocalISO,
  availableBatches,
  examinerBatch,
  onBatchChange,
  examinerScheduleMap,
  togglingSubject,
  scheduleMessage,
  onToggleSubject,
}) => {
  const [examinerCourseFilter, setExaminerCourseFilter] = useState('ALL');
  const [examinerSemesterFilter, setExaminerSemesterFilter] = useState('ALL');

  const examinerAvailableSemesters = useMemo(() => {
    if (examinerCourseFilter === 'ALL') {
      return [
        'Semester 1',
        'Semester 2',
        'First Year - Sem 1',
        'First Year - Sem 2',
        'Second Year - Sem 1',
        'Second Year - Sem 2',
      ];
    }
    const track = resolveCourseTrack(examinerCourseFilter);
    return track === 'BTC'
      ? ['Semester 1', 'Semester 2']
      : [
          'First Year - Sem 1',
          'First Year - Sem 2',
          'Second Year - Sem 1',
          'Second Year - Sem 2',
        ];
  }, [examinerCourseFilter]);

  const groupedExaminerSchedule = useMemo(() => {
    const selectedTrack =
      examinerCourseFilter === 'ALL' ? 'ALL' : resolveCourseTrack(examinerCourseFilter);

    return COURSE_BUCKETS.filter(
      (bucket) => selectedTrack === 'ALL' || bucket.track === selectedTrack
    )
      .map((bucket) => {
        const sections = getSectionsForCourse(bucket.title);
        const subjects = getSubjectsForTrack(bucket.track);

        const groupedSections = sections
          .map((sec) => {
            const items = subjects.filter((sub) => {
              if (sub.sectionKey !== sec.key) return false;
              if (
                examinerSemesterFilter !== 'ALL' &&
                sub.semester !== examinerSemesterFilter
              ) {
                return false;
              }
              return true;
            });
            return { ...sec, items };
          })
          .filter((sec) => sec.items.length > 0);

        return {
          ...bucket,
          sections: groupedSections,
        };
      })
      .filter((bucket) => bucket.sections.length > 0);
  }, [examinerCourseFilter, examinerSemesterFilter]);

  return (
    <div className="live-exam-portal-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">EXAMINER BATCH SCHEDULE CONTROL</span>
          <h3>Enable / Disable Exams for Today ({todayLocalISO})</h3>
        </div>

        <div className="examiner-schedule-filters-row">
          <div className="exam-schedule-batch-picker">
            <label htmlFor="examiner-course-select">Course:</label>
            <select
              id="examiner-course-select"
              value={examinerCourseFilter}
              onChange={(e) => {
                setExaminerCourseFilter(e.target.value);
                setExaminerSemesterFilter('ALL');
              }}
            >
              <option value="ALL">ALL COURSES</option>
              {STUDENT_COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="exam-schedule-batch-picker">
            <label htmlFor="examiner-sem-select">Year / Sem:</label>
            <select
              id="examiner-sem-select"
              value={examinerSemesterFilter}
              onChange={(e) => setExaminerSemesterFilter(e.target.value)}
            >
              <option value="ALL">ALL SEMESTERS</option>
              {examinerAvailableSemesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </div>

          <div className="exam-schedule-batch-picker">
            <label htmlFor="examiner-batch-select">Target Batch:</label>
            <select
              id="examiner-batch-select"
              value={examinerBatch}
              onChange={(e) => onBatchChange(e.target.value)}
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

      {scheduleMessage && <div className="exam-schedule-notice">{scheduleMessage}</div>}

      <div className="exam-course-groups-wrapper">
        {groupedExaminerSchedule.map((courseGroup) => {
          const trackClass = `track-${courseGroup.track.toLowerCase()}`;
          return (
            <div key={courseGroup.key} className={`exam-course-group-box ${trackClass}`}>
              <div className="exam-course-group-header">
                <div className="exam-course-header-left">
                  <span className="exam-course-pill">{courseGroup.title}</span>
                  <span className="exam-course-sub">{courseGroup.subtitle}</span>
                </div>
                <span className="exam-course-total-pill">
                  {courseGroup.sections.reduce((acc, s) => acc + s.items.length, 0)} Subjects
                </span>
              </div>

              <div className="exam-sections-boxes-grid">
                {courseGroup.sections.map((sec) => (
                  <div
                    key={sec.key}
                    className={`exam-year-sem-box sem-${sec.key.toLowerCase()}`}
                  >
                    <div className="exam-year-sem-box-header">
                      <div className="exam-year-sem-title-left">
                        <span className="exam-year-sem-badge">{sec.badgeCode}</span>
                        <div>
                          <h4>{sec.label}</h4>
                          {sec.teluguLabel && (
                            <span className="exam-year-sem-telugu">{sec.teluguLabel}</span>
                          )}
                        </div>
                      </div>
                      <span className="exam-year-sem-count">
                        {sec.items.length} {sec.items.length === 1 ? 'Subject' : 'Subjects'}
                      </span>
                    </div>

                    <div className="exam-schedule-list">
                      {sec.items.map((item) => {
                        const subj = item.label;
                        const isEnabled =
                          examinerScheduleMap[normalizeSubjectKey(subj)] === true;
                        const isBusy = togglingSubject === subj;
                        return (
                          <div
                            key={`${courseGroup.key}-${item.id}`}
                            className={`exam-schedule-row ${
                              isEnabled ? 'exam-schedule-row--enabled' : ''
                            }`}
                          >
                            <div className="exam-schedule-subject-info">
                              <div className="exam-subject-title-line">
                                <strong>{subj}</strong>
                                <span className="exam-inline-tag">{item.semester}</span>
                              </div>
                              <span className="exam-schedule-meta">
                                Course: <strong>{courseGroup.title}</strong> · Category/Term:{' '}
                                <strong>{sec.label}</strong> · Batch:{' '}
                                <strong>{examinerBatch}</strong> · Date:{' '}
                                <strong>{todayLocalISO}</strong>
                              </span>
                            </div>
                            <div className="exam-schedule-actions">
                              <span
                                className={`exam-status-chip ${
                                  isEnabled
                                    ? 'exam-status-chip--open'
                                    : 'exam-status-chip--locked'
                                }`}
                              >
                                {isEnabled ? '🟢 Enabled Today' : '🔒 Not Enabled Today'}
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                className={`exam-toggle-btn ${
                                  isEnabled
                                    ? 'exam-toggle-btn--disable'
                                    : 'exam-toggle-btn--enable'
                                }`}
                                onClick={() => onToggleSubject(subj, !isEnabled)}
                              >
                                {isBusy
                                  ? 'Updating...'
                                  : isEnabled
                                  ? 'Disable for Today'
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
          );
        })}
      </div>
    </div>
  );
};

export default ExaminerBatchSchedule;