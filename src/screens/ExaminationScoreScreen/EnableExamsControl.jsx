/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/EnableExamsControl.jsx
 * @description Examiner schedule controller.
 *              - Expands combined curriculum tracks (`dth_bth`, `mdiv_mth`)
 *                into individual selectable course options (`D.Th`, `B.Th`,
 *                `M.Min / M.Div`, `M.Th`).
 *              - Displays the Target Batch selector and batch tags ONLY when
 *                BTC is selected (non-BTC courses do not use batches).
 *              - Deduplicates Year / Sem options by canonical label key.
 *              - Enforces active exam window: 7:00 AM – 6:00 AM IST
 *                (locked only during 6:00 AM – 6:59 AM IST).
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  formatCanonicalYearSemLabel,
  getTodayDateString,
  isBtcCourse,
  normalizeYearSemKey,
  validateCanEnableExam,
} from './ExaminationHelpers';
import './EnableExamsControl.css';

const DEFAULT_COURSES = [
  {
    track_key: 'btc',
    course_name: 'BTC',
    subtitle: '1-Year Certificate • Core Bible Training',
  },
  {
    track_key: 'dth_bth',
    course_name: 'D.Th & B.Th',
    subtitle: '2-Year Program • Year 1 & Year 2 (Sem 1 & 2)',
  },
  {
    track_key: 'mdiv_mth',
    course_name: 'M.Div & M.Th',
    subtitle: '2-Year Program • Year 1 & Year 2 (Sem 1 & 2)',
  },
];

const isRedundantSemesterLabel = (semesterLabel, sectionLabel) => {
  if (!semesterLabel || !sectionLabel) return false;
  const normSem = normalizeYearSemKey(semesterLabel);
  const normSec = normalizeYearSemKey(sectionLabel);
  return normSem === normSec || normSec.includes(normSem);
};

/**
 * Expands combined curriculum tracks (`dth_bth`, `mdiv_mth`) into individual
 * course dropdown options (`D.Th`, `B.Th`, `M.Min / M.Div`, `M.Th`).
 *
 * @param {Array<Object>} courses - Raw curriculum courses
 * @returns {Array<Object>} Expanded course options
 */
const expandIndividualCourseOptions = (courses = []) => {
  const list =
    Array.isArray(courses) && courses.length > 0 ? courses : DEFAULT_COURSES;
  const options = [];

  list.forEach((c) => {
    const trackKey = String(c.track_key || c.course_name || '').toLowerCase();
    const upperName = String(c.course_name || '').toUpperCase();

    if (trackKey === 'dth_bth' || upperName.includes('D.TH & B.TH')) {
      options.push(
        {
          optionKey: 'dth_bth::D.Th',
          trackKey,
          label: 'D.Th',
          subtitle:
            '2-Year Diploma in Theology • Year 1 & Year 2 (Sem 1 & 2)',
        },
        {
          optionKey: 'dth_bth::B.Th',
          trackKey,
          label: 'B.Th',
          subtitle:
            '2-Year Bachelor of Theology • Year 1 & Year 2 (Sem 1 & 2)',
        }
      );
    } else if (
      trackKey === 'mdiv_mth' ||
      upperName.includes('M.DIV & M.TH') ||
      upperName.includes('M.MIN & M.TH')
    ) {
      options.push(
        {
          optionKey: 'mdiv_mth::M.Min / M.Div',
          trackKey,
          label: 'M.Min / M.Div',
          subtitle:
            'Master of Ministry / Master of Divinity • Year 1 & Year 2',
        },
        {
          optionKey: 'mdiv_mth::M.Th',
          trackKey,
          label: 'M.Th',
          subtitle: 'Master of Theology • Year 1 & Year 2',
        }
      );
    } else {
      const label = c.course_name || String(c.track_key || '').toUpperCase();
      options.push({
        optionKey: `${trackKey}::${label}`,
        trackKey,
        label,
        subtitle: c.subtitle || '',
      });
    }
  });

  return options;
};

export default function EnableExamsControl({
  courses = DEFAULT_COURSES,
  examsList = [],
  batches = [
    'ALL BATCHES',
    'Batch 8',
    'Batch 9',
    'Batch 10',
    'Batch 11',
    'Batch 12',
  ],
  targetBatch = 'ALL',
  onBatchChange,
  onToggleExam,
  todayDate = getTodayDateString(),
}) {
  const [selectedCourseOptionKey, setSelectedCourseOptionKey] = useState('ALL');
  const [selectedSemesterKey, setSelectedSemesterKey] = useState('ALL');
  const [scheduleAlert, setScheduleAlert] = useState('');
  const [now, setNow] = useState(() => new Date());

  const courseOptions = useMemo(
    () => expandIndividualCourseOptions(courses),
    [courses]
  );

  const selectedCourseObj = useMemo(() => {
    if (selectedCourseOptionKey === 'ALL') return null;
    return (
      courseOptions.find((c) => c.optionKey === selectedCourseOptionKey) || null
    );
  }, [courseOptions, selectedCourseOptionKey]);

  const showBatchControls = Boolean(
    selectedCourseObj &&
      (isBtcCourse(selectedCourseObj.trackKey) ||
        isBtcCourse(selectedCourseObj.label))
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setScheduleAlert('');
  }, [todayDate, targetBatch]);

  // Reset Target Batch when switching away from BTC
  useEffect(() => {
    if (
      !showBatchControls &&
      targetBatch !== 'ALL' &&
      targetBatch !== 'ALL BATCHES'
    ) {
      onBatchChange?.('ALL');
    }
  }, [showBatchControls, targetBatch, onBatchChange]);

  const enableValidation = useMemo(
    () => validateCanEnableExam(todayDate, now),
    [todayDate, now]
  );

  // Deduplicate Year / Sem options by canonical key
  const availableSemesters = useMemo(() => {
    const semMap = new Map();
    examsList.forEach((item) => {
      if (selectedCourseObj) {
        const itemTrack = String(item.track_key || 'btc').toLowerCase();
        if (itemTrack !== selectedCourseObj.trackKey) return;
      }
      const rawSem = item.semester || item.semester_label;
      const canonical = normalizeYearSemKey(rawSem);
      if (
        !canonical ||
        canonical === 'all semesters' ||
        semMap.has(canonical)
      ) {
        return;
      }
      semMap.set(canonical, {
        key: canonical,
        label: formatCanonicalYearSemLabel(rawSem),
      });
    });
    return Array.from(semMap.values());
  }, [examsList, selectedCourseObj]);

  const groupedCourses = useMemo(() => {
    const coursesToRender = selectedCourseObj
      ? [selectedCourseObj]
      : courseOptions;

    return coursesToRender
      .map((course) => {
        const matchingExams = examsList
          .filter((item) => {
            const itemTrack = String(item.track_key || 'btc').toLowerCase();
            if (courseOptions.length > 1 && itemTrack !== course.trackKey) {
              return false;
            }
            const sem = item.semester || item.semester_label || '';
            if (
              selectedSemesterKey !== 'ALL' &&
              normalizeYearSemKey(sem) !== selectedSemesterKey
            ) {
              return false;
            }
            return true;
          })
          .map((item) => ({
            id:
              item.id || item.subject_id || item.subject_key || item.title,
            subject_key: item.subject_key || item.title,
            title: item.subject_label || item.subject_name || item.title,
            sectionKey: item.section_key || 'general',
            sectionLabel: formatCanonicalYearSemLabel(
              item.section_label ||
                item.semester ||
                item.semester_label ||
                'Subjects'
            ),
            badgeCode:
              item.section_badge ||
              String(item.section_key || 'SEC').toUpperCase(),
            semester: formatCanonicalYearSemLabel(
              item.semester || item.semester_label || ''
            ),
            isEnabled: Boolean(item.is_enabled),
            rawExam: item,
          }));

        const sectionMap = new Map();
        matchingExams.forEach((ex) => {
          const secGroupKey = normalizeYearSemKey(ex.sectionLabel || ex.sectionKey);
          if (!sectionMap.has(secGroupKey)) {
            sectionMap.set(secGroupKey, {
              key: ex.sectionKey,
              label: ex.sectionLabel,
              badgeCode: ex.badgeCode,
              items: [],
            });
          }
          sectionMap.get(secGroupKey).items.push(ex);
        });

        return {
          ...course,
          isBtc: isBtcCourse(course.trackKey) || isBtcCourse(course.label),
          sections: Array.from(sectionMap.values()),
        };
      })
      .filter((cg) => cg.sections.length > 0);
  }, [courseOptions, selectedCourseObj, selectedSemesterKey, examsList]);

  const handleToggleClick = (exam, courseLabel) => {
    const nextEnabled = !exam.isEnabled;
    if (nextEnabled) {
      const check = validateCanEnableExam(todayDate, new Date());
      if (!check.allowed) {
        const alertMsg = `${String(exam.title || '').toUpperCase()}: ${check.message}`;
        setScheduleAlert(alertMsg);
        return;
      }
    }
    setScheduleAlert('');
    onToggleExam?.(exam.rawExam || exam, courseLabel);
  };

  return (
    <div className="examiner-schedule-card">
      <div className="examiner-header-row">
        <div>
          <span className="examiner-kicker">
            {showBatchControls
              ? 'EXAMINER BTC BATCH SCHEDULE CONTROL'
              : 'EXAMINER EXAM SCHEDULE CONTROL'}
          </span>
          <h2>
            Enable / Disable Exams for Today ({todayDate})
            {showBatchControls ? ` • ${targetBatch}` : ''}
          </h2>
          <p className="exam-window-subnote">
            Active Student Exam Hours: <strong>7:00 AM – 6:00 AM IST</strong>{' '}
            (Enabling is locked between 6:00 AM and 7:00 AM IST)
          </p>
        </div>

        <div className="examiner-filters-cluster">
          <label className="examiner-filter-group">
            <span>Course:</span>
            <select
              value={selectedCourseOptionKey}
              onChange={(e) => {
                const nextKey = e.target.value;
                setSelectedCourseOptionKey(nextKey);
                setSelectedSemesterKey('ALL');
                const matched = courseOptions.find(
                  (c) => c.optionKey === nextKey
                );
                if (
                  !matched ||
                  (!isBtcCourse(matched.trackKey) &&
                    !isBtcCourse(matched.label))
                ) {
                  onBatchChange?.('ALL');
                }
              }}
            >
              <option value="ALL">ALL COURSES</option>
              {courseOptions.map((c) => (
                <option key={c.optionKey} value={c.optionKey}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="examiner-filter-group">
            <span>Year / Sem:</span>
            <select
              value={selectedSemesterKey}
              onChange={(e) => setSelectedSemesterKey(e.target.value)}
            >
              <option value="ALL">ALL SEMESTERS</option>
              {availableSemesters.map((sem) => (
                <option key={sem.key} value={sem.key}>
                  {sem.label}
                </option>
              ))}
            </select>
          </label>

          {/* Target Batch selector shown ONLY when BTC is selected */}
          {showBatchControls && (
            <label className="examiner-filter-group">
              <span>Target Batch:</span>
              <select
                value={targetBatch}
                onChange={(e) => onBatchChange?.(e.target.value)}
              >
                {batches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {(scheduleAlert || !enableValidation.allowed) && (
        <div className="exam-alert-banner" role="alert">
          <span className="exam-alert-banner-icon">⚠️</span>
          <div>
            <strong>Schedule Window Closed:</strong>{' '}
            {scheduleAlert || enableValidation.message}
          </div>
        </div>
      )}

      {groupedCourses.length === 0 ? (
        <div className="exam-empty-box">
          No exams match the selected Course or Year / Semester filter.
        </div>
      ) : (
        <div className="course-groups-stack">
          {groupedCourses.map((courseGroup) => (
            <div key={courseGroup.optionKey} className="exam-course-block">
              <div className="exam-course-banner">
                <span className="course-pill">{courseGroup.label}</span>
                {courseGroup.subtitle && (
                  <span className="course-track-sub">
                    {courseGroup.subtitle}
                  </span>
                )}
              </div>

              {courseGroup.sections.map((sec) => (
                <div key={sec.key} className="exam-year-sem-section">
                  <div className="year-sem-header">
                    <span className="year-sem-badge">{sec.badgeCode}</span>
                    <h4>{sec.label}</h4>
                    <span className="year-sem-count">
                      {sec.items.length}{' '}
                      {sec.items.length === 1 ? 'Exam' : 'Exams'}
                      {courseGroup.isBtc ? ` • ${targetBatch}` : ''} •{' '}
                      {todayDate}
                    </span>
                  </div>

                  <div className="exam-rows-list">
                    {sec.items.map((exam) => {
                      const isEnableBlocked =
                        !exam.isEnabled && !enableValidation.allowed;
                      const showSemesterPill =
                        exam.semester &&
                        !isRedundantSemesterLabel(exam.semester, sec.label);

                      return (
                        <div key={exam.id} className="exam-schedule-row">
                          <div className="exam-row-info">
                            <div className="exam-row-title">
                              <strong>
                                {String(exam.title || '').toUpperCase()}
                              </strong>
                              {showSemesterPill && (
                                <span className="exam-inline-tag">
                                  {exam.semester}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="exam-row-actions">
                            <span
                              className={`exam-status-chip ${
                                exam.isEnabled ? 'enabled' : 'disabled'
                              }`}
                            >
                              {exam.isEnabled
                                ? 'Enabled Today (7:00 AM – 6:00 AM IST)'
                                : '🔒 Not Enabled Today'}
                            </span>

                            <button
                              type="button"
                              disabled={isEnableBlocked}
                              aria-disabled={isEnableBlocked}
                              className={`exam-toggle-btn ${
                                exam.isEnabled
                                  ? 'disable'
                                  : isEnableBlocked
                                    ? 'disabled'
                                    : 'enable'
                              }`}
                              onClick={() =>
                                handleToggleClick(exam, courseGroup.label)
                              }
                            >
                              {exam.isEnabled
                                ? 'Disable'
                                : isEnableBlocked
                                  ? 'Window Locked (6–7 AM)'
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
          ))}
        </div>
      )}
    </div>
  );
}
