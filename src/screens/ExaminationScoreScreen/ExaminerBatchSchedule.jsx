/**
 * ============================================================================
 * @file ExaminerBatchSchedule.jsx
 * @description Admin & Faculty schedule controller grouped by
 *              Course -> Section/Year-Sem -> Subject.
 *              - BTC groups subjects into OT, LIFE OF CHRIST, and NT
 *                subsections with bilingual labels and displays the OT/NT
 *                section controls and Target Batch selector ONLY when BTC is
 *                selected.
 *              - Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) group
 *                subjects by Year & Semester and hide Batch controls.
 *              - Blocks enabling exams outside 7:00 AM – 10:00 PM IST.
 *              - Uses `ExaminerBatchSchedule.css` exclusively (zero inline CSS).
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  findScheduleForSubject,
  getExamWindowStatus,
  isBtcCourse,
  validateCanEnableExam,
} from './ExaminationHelpers';
import './ExaminerBatchSchedule.css';

const BTC_SECTIONS = [
  {
    key: 'OT',
    badge_code: 'OT',
    label: 'Old Testament',
    telugu_label: 'పాత నిబంధన',
    tone: 'amber',
  },
  {
    key: 'LIFE_OF_CHRIST',
    badge_code: 'LIFE OF CHRIST',
    label: 'Life of Christ',
    telugu_label: 'క్రీస్తు జీవిత చరిత్ర',
    tone: 'teal',
  },
  {
    key: 'NT',
    badge_code: 'NT',
    label: 'New Testament',
    telugu_label: 'కొత్త నిబంధన',
    tone: 'blue',
  },
];

const toCompactToken = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const resolveBtcSectionKey = (sub) => {
  const raw = `${sub?.subject_key || ''} ${sub?.subject_name || ''}`.toLowerCase();
  const compact = toCompactToken(raw);

  if (
    compact.includes('lifeofchrist') ||
    compact.includes('christlife') ||
    compact.includes('evangelism') ||
    (raw.includes('life') && raw.includes('christ'))
  ) {
    return 'LIFE_OF_CHRIST';
  }

  const otKeywords = [
    'pentateuch',
    'torah',
    'historical',
    'poetic',
    'poetry',
    'psalm',
    'proverb',
    'ecclesiastes',
    'songofsolomon',
    'majorprophet',
    'minorprophet',
    'isaiah',
    'jeremiah',
    'lamentation',
    'ezekiel',
    'daniel',
    'hosea',
    'joel',
    'amos',
    'obadiah',
    'jonah',
    'micah',
    'nahum',
    'habakkuk',
    'zephaniah',
    'haggai',
    'zechariah',
    'malachi',
  ];

  if (otKeywords.some((kw) => compact.includes(kw))) {
    return 'OT';
  }

  return 'NT';
};

const isRedundantSemesterLabel = (semesterLabel, sectionLabel) => {
  if (!semesterLabel || !sectionLabel) return false;
  const normSem = semesterLabel
    .toLowerCase()
    .replace(/[•—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const normSec = sectionLabel
    .toLowerCase()
    .replace(/[•—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return normSem === normSec || normSec.includes(normSem);
};

const expandIndividualCourses = (courses = []) => {
  const expanded = [];
  courses.forEach((c) => {
    const trackKey = String(c.track_key || '').toLowerCase();
    const upperName = String(c.course_name || '').toUpperCase();
    if (trackKey === 'dth_bth' || upperName.includes('D.TH & B.TH')) {
      expanded.push(
        { ...c, ui_key: 'D.Th', course_name: 'D.Th', usesBtcSubsections: false },
        { ...c, ui_key: 'B.Th', course_name: 'B.Th', usesBtcSubsections: false }
      );
    } else if (
      trackKey === 'mdiv_mth' ||
      upperName.includes('M.DIV & M.TH') ||
      upperName.includes('M.MIN & M.TH')
    ) {
      expanded.push(
        {
          ...c,
          ui_key: 'M.Min / M.Div',
          course_name: 'M.Min / M.Div',
          usesBtcSubsections: false,
        },
        { ...c, ui_key: 'M.Th', course_name: 'M.Th', usesBtcSubsections: false }
      );
    } else {
      const isBtc = isBtcCourse(trackKey) || isBtcCourse(upperName);
      expanded.push({
        ...c,
        ui_key: c.course_name || c.track_key,
        usesBtcSubsections: isBtc,
      });
    }
  });
  return expanded;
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
  const [selectedCourseUiKey, setSelectedCourseUiKey] = useState('ALL');
  const [selectedBtcSectionKey, setSelectedBtcSectionKey] = useState('ALL');
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [togglingSubjectKey, setTogglingSubjectKey] = useState('');
  const [scheduleAlert, setScheduleAlert] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setScheduleAlert('');
  }, [selectedDate, selectedBatch]);

  const mergedBatches = useMemo(() => {
    const set = new Set([
      'ALL',
      'Batch 8',
      'Batch 9',
      'Batch 10',
      'Batch 11',
      'Batch 12',
      'Batch 13',
      'Batch 14',
      'Batch 15',
      ...(Array.isArray(availableBatches) ? availableBatches : []),
    ]);
    return Array.from(set);
  }, [availableBatches]);

  const individualCourses = useMemo(
    () => expandIndividualCourses(courses),
    [courses]
  );

  // BTC-only controls (OT/NT sections & Target Batch selector)
  const isBtcSelected = useMemo(() => {
    if (selectedCourseUiKey === 'ALL') return false;
    const matched = individualCourses.find((c) => c.ui_key === selectedCourseUiKey);
    return Boolean(
      matched?.usesBtcSubsections ||
        isBtcCourse(matched?.track_key) ||
        isBtcCourse(matched?.course_name)
    );
  }, [individualCourses, selectedCourseUiKey]);

  // Reset selectedBatch to 'ALL' whenever course filter is not BTC
  useEffect(() => {
    if (!isBtcSelected && selectedBatch !== 'ALL') {
      setSelectedBatch('ALL');
    }
  }, [isBtcSelected, selectedBatch, setSelectedBatch]);

  const normalizedSectionsByTrack = useMemo(() => {
    const map = {};
    Object.entries(sectionsByTrack || {}).forEach(([tk, val]) => {
      map[String(tk || '').toLowerCase()] = Array.isArray(val) ? val : [];
    });
    return map;
  }, [sectionsByTrack]);

  const normalizedSubjectsByTrack = useMemo(() => {
    const map = {};
    Object.entries(subjectsByTrack || {}).forEach(([tk, val]) => {
      map[String(tk || '').toLowerCase()] = Array.isArray(val) ? val : [];
    });
    return map;
  }, [subjectsByTrack]);

  const availableSemesters = useMemo(() => {
    const semSet = new Set();
    const targetCourses =
      selectedCourseUiKey === 'ALL'
        ? individualCourses
        : individualCourses.filter((c) => c.ui_key === selectedCourseUiKey);

    targetCourses.forEach((course) => {
      const tk = String(course.track_key || '').toLowerCase();
      (normalizedSubjectsByTrack[tk] || []).forEach((sub) => {
        if (sub.semester) semSet.add(sub.semester);
      });
    });

    return Array.from(semSet);
  }, [individualCourses, normalizedSubjectsByTrack, selectedCourseUiKey]);

  const groupedCourses = useMemo(() => {
    const coursesToRender =
      selectedCourseUiKey === 'ALL'
        ? individualCourses
        : individualCourses.filter((c) => c.ui_key === selectedCourseUiKey);

    return coursesToRender
      .map((course) => {
        const tk = String(course.track_key || '').toLowerCase();
        const isBtc = Boolean(course.usesBtcSubsections || isBtcCourse(tk));
        const trackSections = normalizedSectionsByTrack[tk] || [];
        const trackSubjects = normalizedSubjectsByTrack[tk] || [];
        const knownSectionKeys = new Set(trackSections.map((s) => s.section_key));

        const filterAndMapSubject = (sub) => {
          if (selectedSemester !== 'ALL' && sub.semester !== selectedSemester) {
            return null;
          }
          if (
            isBtc &&
            isBtcSelected &&
            selectedBtcSectionKey !== 'ALL' &&
            resolveBtcSectionKey(sub) !== selectedBtcSectionKey
          ) {
            return null;
          }
          const sched = findScheduleForSubject(
            schedules,
            sub,
            isBtc ? selectedBatch : 'ALL',
            selectedDate
          );
          return {
            ...sub,
            btcSectionKey: resolveBtcSectionKey(sub),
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
          isBtc,
          sections: groupedSections,
          totalCourseExams,
        };
      })
      .filter((cg) => cg.sections.length > 0);
  }, [
    individualCourses,
    normalizedSectionsByTrack,
    normalizedSubjectsByTrack,
    selectedCourseUiKey,
    selectedSemester,
    isBtcSelected,
    selectedBtcSectionKey,
    schedules,
    selectedBatch,
    selectedDate,
  ]);

  const enableValidation = useMemo(
    () => validateCanEnableExam(selectedDate, now),
    [selectedDate, now]
  );

  const handleToggleExam = async (subjectRecord, isBtcTrack) => {
    const nextEnabled = !subjectRecord.isEnabled;

    if (nextEnabled) {
      const check = validateCanEnableExam(selectedDate, new Date());
      if (!check.allowed) {
        const alertMsg = `${subjectRecord.subject_name}: ${check.message}`;
        setScheduleAlert(alertMsg);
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
          batch: isBtcTrack ? selectedBatch || 'ALL' : 'ALL',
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
    } finally {
      setTogglingSubjectKey('');
    }
  };

  const renderScheduleSubjectRow = (exam, courseGroup, secLabel, showBtcPill) => {
    const isBusy = togglingSubjectKey === exam.subject_key;
    const windowStatus = getExamWindowStatus(selectedDate, exam.isEnabled, now);
    const isEnableBlocked = !exam.isEnabled && !enableValidation.allowed;
    const showSemesterPill =
      exam.semester && !isRedundantSemesterLabel(exam.semester, secLabel);
    const btcMeta = showBtcPill
      ? BTC_SECTIONS.find((s) => s.key === exam.btcSectionKey)
      : null;

    return (
      <div
        key={`${courseGroup.ui_key}-${exam.subject_key}`}
        className={`exam-schedule-row ${
          windowStatus.isOpen ? 'exam-schedule-row--enabled' : ''
        }`}
      >
        <div className="exam-subject-title-line">
          <strong>{String(exam.subject_name || '').toUpperCase()}</strong>
          {btcMeta && (
            <span className={`live-exam-section-pill tone-${btcMeta.tone}`}>
              {btcMeta.badge_code}
            </span>
          )}
          {showSemesterPill && (
            <span className="exam-inline-tag">{exam.semester}</span>
          )}
          {exam.credit_hours && (
            <span className="exam-inline-tag">{exam.credit_hours} Credits</span>
          )}
        </div>

        <div className="exam-schedule-actions">
          <span
            className={`exam-status-chip ${
              windowStatus.isOpen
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
            disabled={isBusy || isEnableBlocked}
            aria-disabled={isBusy || isEnableBlocked}
            className={`exam-toggle-btn ${
              exam.isEnabled
                ? 'exam-toggle-btn--disable'
                : isEnableBlocked
                  ? 'exam-toggle-btn--blocked'
                  : 'exam-toggle-btn--enable'
            }`}
            onClick={() => handleToggleExam(exam, courseGroup.isBtc)}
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
  };

  const batchDisplayLabel =
    selectedBatch === 'ALL' ? 'ALL BATCHES' : selectedBatch;

  const btcSectionsToRender =
    selectedBtcSectionKey === 'ALL'
      ? BTC_SECTIONS
      : BTC_SECTIONS.filter((s) => s.key === selectedBtcSectionKey);

  return (
    <div className="live-exam-portal-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">
            {isBtcSelected
              ? 'EXAMINER BTC BATCH SCHEDULE CONTROL'
              : 'EXAMINER EXAM SCHEDULE CONTROL'}
          </span>
          <h3>
            Enable / Disable Exams for Today ({selectedDate})
            {isBtcSelected ? ` • ${batchDisplayLabel}` : ''}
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
              value={selectedCourseUiKey}
              onChange={(e) => {
                setSelectedCourseUiKey(e.target.value);
                setSelectedBtcSectionKey('ALL');
                setSelectedSemester('ALL');
              }}
            >
              <option value="ALL">ALL COURSES</option>
              {individualCourses.map((c) => (
                <option key={c.ui_key} value={c.ui_key}>
                  {c.course_name}
                </option>
              ))}
            </select>
          </div>

          {isBtcSelected && (
            <div className="exam-schedule-batch-picker">
              <label htmlFor="exam-sched-btc-section">Section:</label>
              <select
                id="exam-sched-btc-section"
                value={selectedBtcSectionKey}
                onChange={(e) => setSelectedBtcSectionKey(e.target.value)}
              >
                <option value="ALL">ALL SECTIONS (OT / LIFE OF CHRIST / NT)</option>
                {BTC_SECTIONS.map((sec) => (
                  <option key={sec.key} value={sec.key}>
                    {sec.badge_code} — {sec.label}
                  </option>
                ))}
              </select>
            </div>
          )}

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

          {/* Target Batch selector shown ONLY when BTC is selected */}
          {isBtcSelected && (
            <div className="exam-schedule-batch-picker">
              <label htmlFor="exam-sched-batch">Target Batch:</label>
              <select
                id="exam-sched-batch"
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
              >
                {mergedBatches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ALL' ? 'ALL BATCHES' : b}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {isBtcSelected && (
        <div className="live-exam-section-overview-strip">
          {BTC_SECTIONS.map((sec) => {
            const isSelected = selectedBtcSectionKey === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                className={`live-exam-section-chip-btn tone-${sec.tone} ${
                  isSelected ? 'active' : ''
                }`}
                onClick={() =>
                  setSelectedBtcSectionKey((prev) => (prev === sec.key ? 'ALL' : sec.key))
                }
              >
                <span className="live-exam-section-chip-code">{sec.badge_code}</span>
                <span className="live-exam-section-chip-sub">{sec.label}</span>
              </button>
            );
          })}
        </div>
      )}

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

      {groupedCourses.length === 0 ? (
        <div className="exam-empty-box">
          No subjects match the selected Course or Semester filter.
        </div>
      ) : (
        <div className="exam-course-groups-wrapper">
          {groupedCourses.map((courseGroup) => (
            <div
              key={courseGroup.ui_key}
              className={`exam-course-group-box track-${String(
                courseGroup.track_key || ''
              ).toLowerCase()}`}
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
                {courseGroup.sections.map((sec) => {
                  const btcSubsections = courseGroup.isBtc
                    ? btcSectionsToRender
                        .map((examSec) => ({
                          ...examSec,
                          items: sec.items.filter(
                            (sub) => sub.btcSectionKey === examSec.key
                          ),
                        }))
                        .filter((group) => group.items.length > 0)
                    : [];

                  return (
                    <div
                      key={`${courseGroup.ui_key}-${sec.section_key}`}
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
                          {courseGroup.isBtc ? ` • ${batchDisplayLabel}` : ''} • {selectedDate}
                        </span>
                      </div>

                      {courseGroup.isBtc ? (
                        <div className="live-exam-subsections-list">
                          {btcSubsections.map((subsec) => (
                            <div
                              key={`${sec.section_key}-${subsec.key}`}
                              className={`live-exam-subsection tone-${subsec.tone}`}
                            >
                              <div className="live-exam-subsection-header">
                                <div className="live-exam-subsection-label">
                                  <span
                                    className={`live-exam-section-pill tone-${subsec.tone}`}
                                  >
                                    {subsec.badge_code}
                                  </span>
                                  <span className="live-exam-subsection-title">
                                    {subsec.label}
                                  </span>
                                  {subsec.telugu_label && (
                                    <span className="live-exam-subsection-te">
                                      • {subsec.telugu_label}
                                    </span>
                                  )}
                                </div>
                                <span className="live-exam-subsection-count">
                                  {subsec.items.length}{' '}
                                  {subsec.items.length === 1 ? 'Exam' : 'Exams'}
                                </span>
                              </div>

                              <div className="exam-schedule-list">
                                {subsec.items.map((exam) =>
                                  renderScheduleSubjectRow(
                                    exam,
                                    courseGroup,
                                    sec.label,
                                    true
                                  )
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="exam-schedule-list">
                          {sec.items.map((exam) =>
                            renderScheduleSubjectRow(
                              exam,
                              courseGroup,
                              sec.label,
                              false
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExaminerBatchSchedule;