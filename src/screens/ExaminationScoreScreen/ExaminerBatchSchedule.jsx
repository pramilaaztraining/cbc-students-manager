/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/ExaminerBatchSchedule.jsx
 * @description Admin & Faculty schedule controller grouped by
 *              Course -> Section/Year-Sem -> Subject.
 *              - BTC groups subjects into OT, LIFE OF CHRIST, and NT
 *                subsections (with Synoptic Gospels under NT), hides
 *                Year / Sem, and displays OT/NT section chips and Target Batch
 *                selector ONLY when BTC is selected.
 *              - Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) group
 *                subjects by deduplicated Year & Semester and hide Batch
 *                controls.
 *              - Enforces active exam window: 7:00 AM – 6:00 AM IST (locked
 *                only between 6:00 AM and 6:59 AM IST) and prevents enabling
 *                exams for dates prior to the active overnight IST window anchor.
 *              - Uses `ExaminerBatchSchedule.css` exclusively (zero inline CSS).
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  findScheduleForSubject,
  formatCanonicalYearSemLabel,
  getEffectiveExamAnchorDate,
  getTodayDateString,
  isBtcCourse,
  isClosedHistoricalBatch,
  isUnassignedBatchValue,
  normalizeScheduleDateIso,
  normalizeYearSemKey,
  validateCanEnableExam,
} from './ExaminationHelpers';
import './ExaminerBatchSchedule.css';

const START_MINUTE_IST = 7 * 60; // 07:00 AM IST
const END_MINUTE_IST = 6 * 60;   // 06:00 AM IST next day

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

// Computes live IST clock text and whether student exam hours are active
function getIstScheduleWindow(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const totalMinutes = hour * 60 + minute;

  // Overnight active window: 7:00 AM – 6:00 AM IST (locked only 6:00 AM – 6:59 AM IST)
  const isOpen =
    totalMinutes >= START_MINUTE_IST || totalMinutes < END_MINUTE_IST;

  const formattedIstTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  return {
    isOpen,
    formattedIstTime: `${formattedIstTime} IST`,
  };
}

// Classifies BTC subjects into OT, LIFE_OF_CHRIST, or NT subsections
const resolveBtcSectionKey = (sub) => {
  const raw = `${sub?.subject_key || ''} ${sub?.subject_name || ''}`.toLowerCase();
  const compact = toCompactToken(raw);

  // Only Life of Christ & Evangelism belong to LIFE_OF_CHRIST; Synoptic Gospels belongs to NT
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

// Avoids repeating a semester pill when the section heading already displays it
const isRedundantSemesterLabel = (semesterLabel, sectionLabel) => {
  if (!semesterLabel || !sectionLabel) return false;
  const normSem = normalizeYearSemKey(semesterLabel);
  const normSec = normalizeYearSemKey(sectionLabel);
  return normSem === normSec || normSec.includes(normSem);
};

// Expands multi-degree curriculum entries into individual course options
const expandIndividualCourses = (courses = []) => {
  const expanded = [];
  const seenKeys = new Set();

  courses.forEach((c) => {
    const trackKey = String(c.track_key || c.course_code || '').toLowerCase();
    const upperName = String(c.course_name || c.name || '').toUpperCase();

    if (trackKey === 'dth_bth' || upperName.includes('D.TH & B.TH')) {
      [
        {
          ...c,
          track_key: 'dth_bth',
          ui_key: 'D.Th',
          course_name: 'D.Th',
          usesBtcSubsections: false,
        },
        {
          ...c,
          track_key: 'dth_bth',
          ui_key: 'B.Th',
          course_name: 'B.Th',
          usesBtcSubsections: false,
        },
      ].forEach((item) => {
        if (!seenKeys.has(item.ui_key)) {
          seenKeys.add(item.ui_key);
          expanded.push(item);
        }
      });
    } else if (
      trackKey === 'mdiv_mth' ||
      upperName.includes('M.DIV & M.TH') ||
      upperName.includes('M.MIN & M.TH')
    ) {
      [
        {
          ...c,
          track_key: 'mdiv_mth',
          ui_key: 'M.Min / M.Div',
          course_name: 'M.Min / M.Div',
          usesBtcSubsections: false,
        },
        {
          ...c,
          track_key: 'mdiv_mth',
          ui_key: 'M.Th',
          course_name: 'M.Th',
          usesBtcSubsections: false,
        },
      ].forEach((item) => {
        if (!seenKeys.has(item.ui_key)) {
          seenKeys.add(item.ui_key);
          expanded.push(item);
        }
      });
    } else {
      const isBtc = isBtcCourse(trackKey) || isBtcCourse(upperName);
      const uiKey = c.course_name || c.name || c.track_key;
      if (uiKey && !seenKeys.has(uiKey)) {
        seenKeys.add(uiKey);
        expanded.push({
          ...c,
          track_key: isBtc ? 'btc' : trackKey,
          ui_key: uiKey,
          course_name: uiKey,
          usesBtcSubsections: isBtc,
        });
      }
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
  const [selectedSemesterKey, setSelectedSemesterKey] = useState('ALL');
  const [togglingRowToken, setTogglingRowToken] = useState('');
  const [scheduleAlert, setScheduleAlert] = useState('');
  const [scheduleSuccess, setScheduleSuccess] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setScheduleAlert('');
    setScheduleSuccess('');
  }, [selectedDate, selectedBatch]);

  const istWindow = useMemo(() => getIstScheduleWindow(now), [now]);
  const todayIso = getTodayDateString();
  const effectiveAnchorIso = getEffectiveExamAnchorDate(now);
  const normalizedSelectedDate = normalizeScheduleDateIso(
    selectedDate,
    todayIso
  );
  const isPastDateSelected = normalizedSelectedDate < effectiveAnchorIso;
  const enableCheck = useMemo(
    () => validateCanEnableExam(normalizedSelectedDate, now),
    [normalizedSelectedDate, now]
  );
  const canEnableNow = enableCheck.allowed;

  // Database-driven active BTC batches (excludes unassigned values and closed Batch 1–7)
  const activeBtcBatches = useMemo(() => {
    const batchSet = new Set(['ALL']);
    (Array.isArray(availableBatches) ? availableBatches : []).forEach((b) => {
      const label = String(b || '').trim();
      if (!label || label.toUpperCase() === 'ALL') return;
      if (isUnassignedBatchValue(label) || isClosedHistoricalBatch(label)) return;
      batchSet.add(label);
    });
    return Array.from(batchSet);
  }, [availableBatches]);

  const individualCourses = useMemo(
    () => expandIndividualCourses(courses),
    [courses]
  );

  // BTC-only controls (OT/NT sections & Target Batch selector)
  const isBtcSelected = useMemo(() => {
    if (selectedCourseUiKey === 'ALL') return false;
    const matched = individualCourses.find(
      (c) => c.ui_key === selectedCourseUiKey
    );
    return Boolean(
      matched?.usesBtcSubsections ||
        isBtcCourse(matched?.track_key) ||
        isBtcCourse(matched?.course_name)
    );
  }, [individualCourses, selectedCourseUiKey]);

  // Reset batch and semester whenever course changes or batch becomes invalid
  useEffect(() => {
    if (!isBtcSelected && selectedBatch !== 'ALL') {
      setSelectedBatch('ALL');
    }
    if (isBtcSelected && selectedSemesterKey !== 'ALL') {
      setSelectedSemesterKey('ALL');
    }
  }, [isBtcSelected, selectedBatch, setSelectedBatch, selectedSemesterKey]);

  useEffect(() => {
    if (selectedBatch !== 'ALL' && !activeBtcBatches.includes(selectedBatch)) {
      setSelectedBatch('ALL');
    }
  }, [activeBtcBatches, selectedBatch, setSelectedBatch]);

  // Deduplicate sections per track using canonical Year/Sem key (skip semesters for BTC)
  const normalizedSectionsByTrack = useMemo(() => {
    const map = {};
    Object.entries(sectionsByTrack || {}).forEach(([tk, val]) => {
      const lowerTk = String(tk || '').toLowerCase();
      if (isBtcCourse(lowerTk)) {
        map[lowerTk] = [
          {
            section_key: 'btc_all',
            badge_code: 'BTC',
            label: 'Bible Training Course — All Subjects',
            telugu_label: 'బైబిల్ శిక్షణా కోర్సు • అన్ని సబ్జెక్టులు',
          },
        ];
        return;
      }

      const seenCanonicalKeys = new Set();
      const deduped = [];
      (Array.isArray(val) ? val : []).forEach((sec) => {
        const rawLabel = String(
          sec?.label || sec?.section_label || ''
        ).trim();
        const formattedLabel = formatCanonicalYearSemLabel(rawLabel);
        const canonicalSemKey = normalizeYearSemKey(formattedLabel);
        const key = String(
          sec?.section_key || sec?.section_code || canonicalSemKey
        ).trim();
        if (!canonicalSemKey || !key) return;
        if (
          canonicalSemKey.includes('core bible training') ||
          seenCanonicalKeys.has(canonicalSemKey)
        ) {
          return;
        }
        seenCanonicalKeys.add(canonicalSemKey);
        deduped.push({
          ...sec,
          section_key: key,
          canonicalSemKey,
          badge_code:
            sec.badge_code || key.toUpperCase().replace('_', '-'),
          label: formattedLabel,
        });
      });
      map[lowerTk] = deduped;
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

  // Deduplicated Year / Sem dropdown options (used ONLY for non-BTC courses)
  const availableSemesters = useMemo(() => {
    if (isBtcSelected) return [];

    const semMap = new Map();
    const targetCourses =
      selectedCourseUiKey === 'ALL'
        ? individualCourses.filter(
            (c) => !c.usesBtcSubsections && !isBtcCourse(c.track_key)
          )
        : individualCourses.filter((c) => c.ui_key === selectedCourseUiKey);

    const registerSem = (rawLabel) => {
      const formatted = formatCanonicalYearSemLabel(rawLabel);
      const canonical = normalizeYearSemKey(formatted);
      if (
        !canonical ||
        canonical === 'all semesters' ||
        canonical.includes('core bible training') ||
        semMap.has(canonical)
      ) {
        return;
      }
      semMap.set(canonical, {
        key: canonical,
        label: formatted,
      });
    };

    targetCourses.forEach((course) => {
      const tk = String(course.track_key || '').toLowerCase();
      if (isBtcCourse(tk)) return;

      (normalizedSectionsByTrack[tk] || []).forEach((sec) => {
        registerSem(sec.label);
      });

      (normalizedSubjectsByTrack[tk] || []).forEach((sub) => {
        registerSem(sub.semester || sub.section_label);
      });
    });

    return Array.from(semMap.values());
  }, [
    isBtcSelected,
    individualCourses,
    normalizedSectionsByTrack,
    normalizedSubjectsByTrack,
    selectedCourseUiKey,
  ]);

  const groupedCourses = useMemo(() => {
    const coursesToRender =
      selectedCourseUiKey === 'ALL'
        ? individualCourses
        : individualCourses.filter((c) => c.ui_key === selectedCourseUiKey);

    const effectiveBatch = isUnassignedBatchValue(selectedBatch)
      ? 'ALL'
      : selectedBatch;

    return coursesToRender
      .map((course) => {
        const tk = String(course.track_key || '').toLowerCase();
        const isBtc = Boolean(course.usesBtcSubsections || isBtcCourse(tk));
        const trackSections = normalizedSectionsByTrack[tk] || [];
        const trackSubjects = normalizedSubjectsByTrack[tk] || [];
        const knownSectionKeys = new Set(
          trackSections.map((s) => s.section_key)
        );
        const knownCanonicalKeys = new Set(
          trackSections.map((s) => normalizeYearSemKey(s.label))
        );

        const filterAndMapSubject = (sub) => {
          const cleanSem = formatCanonicalYearSemLabel(
            sub.semester || sub.section_label || ''
          );
          if (
            !isBtc &&
            selectedSemesterKey !== 'ALL' &&
            normalizeYearSemKey(cleanSem) !== selectedSemesterKey
          ) {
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
            isBtc ? effectiveBatch : 'ALL',
            normalizedSelectedDate
          );

          return {
            ...sub,
            semester: cleanSem || sub.semester,
            btcSectionKey: resolveBtcSectionKey(sub),
            isEnabled: Boolean(sched?.is_enabled),
            scheduleRow: sched,
          };
        };

        const groupedSections = isBtc
          ? [
              {
                section_key: 'btc_all',
                badge_code: 'BTC',
                label: 'Bible Training Course — All Subjects',
                telugu_label: 'బైబిల్ శిక్షణా కోర్సు • అన్ని సబ్జెక్టులు',
                items: trackSubjects.map(filterAndMapSubject).filter(Boolean),
              },
            ].filter((sec) => sec.items.length > 0)
          : trackSections
              .map((sec) => {
                const secCanonical = normalizeYearSemKey(sec.label);
                return {
                  ...sec,
                  items: trackSubjects
                    .filter(
                      (sub) =>
                        sub.section_key === sec.section_key ||
                        normalizeYearSemKey(
                          sub.semester || sub.section_label
                        ) === secCanonical
                    )
                    .map(filterAndMapSubject)
                    .filter(Boolean),
                };
              })
              .filter((sec) => sec.items.length > 0);

        if (!isBtc) {
          const unmappedSubjects = trackSubjects
            .filter((sub) => {
              const subSemCanonical = normalizeYearSemKey(
                sub.semester || sub.section_label
              );
              return (
                !knownSectionKeys.has(sub.section_key) &&
                !knownCanonicalKeys.has(subSemCanonical)
              );
            })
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
    selectedSemesterKey,
    isBtcSelected,
    selectedBtcSectionKey,
    schedules,
    selectedBatch,
    normalizedSelectedDate,
  ]);

  const handleToggleExam = async (subjectRecord, isBtcTrack, courseGroup) => {
    const nextEnabled = !subjectRecord.isEnabled;
    const liveNow = new Date();
    const liveValidation = validateCanEnableExam(normalizedSelectedDate, liveNow);

    if (nextEnabled && !liveValidation.allowed) {
      setScheduleAlert(
        `${subjectRecord.subject_name}: ${liveValidation.message}`
      );
      return;
    }

    const targetBatch =
      isBtcTrack && !isUnassignedBatchValue(selectedBatch)
        ? selectedBatch
        : 'ALL';
    const rowToken = `${courseGroup.ui_key}::${subjectRecord.subject_key}`;

    setScheduleAlert('');
    setScheduleSuccess('');
    setTogglingRowToken(rowToken);

    try {
      const response = await authorizedApiFetch('/api/exams/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: String(subjectRecord.subject_name || '')
            .trim()
            .toUpperCase(),
          subject_key: subjectRecord.subject_key,
          course: courseGroup.course_name || subjectRecord.course_code || null,
          batch: targetBatch,
          exam_date: normalizedSelectedDate,
          is_enabled: nextEnabled,
          updated_by:
            currentUser?.email || currentUser?.full_name || 'Examiner',
        }),
      });

      const data =
        typeof response?.json === 'function'
          ? await response.json().catch(() => ({}))
          : response || {};

      if (response?.ok === false) {
        throw new Error(data.error || 'Failed to update exam schedule');
      }

      setScheduleSuccess(
        `${String(subjectRecord.subject_name || '').toUpperCase()} ${
          nextEnabled ? 'enabled' : 'disabled'
        } for ${normalizedSelectedDate}.`
      );
      await onRefreshSchedules?.();
    } catch (err) {
      console.error('Error updating exam schedule:', err);
      setScheduleAlert(err?.message || 'Unable to update exam schedule.');
    } finally {
      setTogglingRowToken('');
    }
  };

  const renderScheduleSubjectRow = (
    exam,
    courseGroup,
    secLabel,
    showBtcPill
  ) => {
    const rowToken = `${courseGroup.ui_key}::${exam.subject_key}`;
    const isBusy = togglingRowToken === rowToken;
    const isEnableBlocked = !exam.isEnabled && !canEnableNow;
    const showSemesterPill =
      !courseGroup.isBtc &&
      exam.semester &&
      !isRedundantSemesterLabel(exam.semester, secLabel);
    const btcMeta = showBtcPill
      ? BTC_SECTIONS.find((s) => s.key === exam.btcSectionKey)
      : null;

    return (
      <div
        key={rowToken}
        className={`exam-schedule-row ${
          exam.isEnabled ? 'exam-schedule-row--enabled' : ''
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
            <span className="exam-inline-tag">
              {exam.credit_hours} Credits
            </span>
          )}
        </div>

        <div className="exam-schedule-actions">
          <span
            className={`exam-status-chip ${
              exam.isEnabled
                ? 'exam-status-chip--open'
                : 'exam-status-chip--locked'
            }`}
          >
            {exam.isEnabled
              ? 'Enabled (7:00 AM – 6:00 AM IST)'
              : 'Disabled'}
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
            onClick={() =>
              handleToggleExam(exam, courseGroup.isBtc, courseGroup)
            }
          >
            {isBusy
              ? 'Saving...'
              : exam.isEnabled
                ? 'Disable Exam'
                : isPastDateSelected
                  ? 'Past Date Locked'
                  : isEnableBlocked
                    ? 'Window Locked (6–7 AM)'
                    : 'Enable Exam'}
          </button>
        </div>
      </div>
    );
  };

  const batchDisplayLabel =
    !selectedBatch ||
    selectedBatch === 'ALL' ||
    isUnassignedBatchValue(selectedBatch)
      ? 'ALL BATCHES'
      : selectedBatch;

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
            Enable / Disable Exams for Today ({normalizedSelectedDate})
            {isBtcSelected ? ` • ${batchDisplayLabel}` : ''}
          </h3>
          <p className="exam-window-subnote">
            Active Student Exam Hours:{' '}
            <strong>7:00 AM – 6:00 AM IST</strong> (Enabling is locked only
            between 6:00 AM and 7:00 AM IST • Current:{' '}
            {istWindow.formattedIstTime})
          </p>
        </div>

        <div className="examiner-schedule-filters-row">
          <div className="exam-schedule-batch-picker">
            <label htmlFor="exam-sched-date">Date:</label>
            <input
              id="exam-sched-date"
              type="date"
              value={normalizedSelectedDate}
              onChange={(e) =>
                setSelectedDate(e.target.value || getTodayDateString())
              }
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
                setSelectedSemesterKey('ALL');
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
                <option value="ALL">
                  ALL SECTIONS (OT / LIFE OF CHRIST / NT)
                </option>
                {BTC_SECTIONS.map((sec) => (
                  <option key={sec.key} value={sec.key}>
                    {sec.badge_code} — {sec.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isBtcSelected && (
            <div className="exam-schedule-batch-picker">
              <label htmlFor="exam-sched-sem">Year / Sem:</label>
              <select
                id="exam-sched-sem"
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
            </div>
          )}

          {isBtcSelected && (
            <div className="exam-schedule-batch-picker">
              <label htmlFor="exam-sched-batch">Target Batch:</label>
              <select
                id="exam-sched-batch"
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
              >
                {activeBtcBatches.map((b) => (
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
                  setSelectedBtcSectionKey((prev) =>
                    prev === sec.key ? 'ALL' : sec.key
                  )
                }
              >
                <span className="live-exam-section-chip-code">
                  {sec.badge_code}
                </span>
                <span className="live-exam-section-chip-sub">
                  {sec.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {(scheduleAlert || !canEnableNow) && (
        <div className="exam-alert-banner" role="alert">
          <span className="exam-alert-banner-icon">⚠️</span>
          <div>
            <strong>
              {isPastDateSelected
                ? 'Past Date Locked:'
                : 'Schedule Window Closed:'}
            </strong>{' '}
            {scheduleAlert ||
              enableCheck.message ||
              'Enabling is locked between 6:00 AM and 7:00 AM IST. Active student exam hours are 7:00 AM – 6:00 AM IST.'}
          </div>
        </div>
      )}

      {scheduleSuccess && (
        <div className="exam-schedule-notice" role="status">
          ✓ {scheduleSuccess}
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
                  <span className="exam-course-pill">
                    {courseGroup.course_name}
                  </span>
                  <span className="exam-course-sub">
                    {courseGroup.subtitle || courseGroup.title}
                  </span>
                </div>

                <span className="exam-course-total-pill">
                  {courseGroup.totalCourseExams}{' '}
                  {courseGroup.totalCourseExams === 1
                    ? 'Subject'
                    : 'Subjects'}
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
                          <span className="exam-year-sem-badge">
                            {sec.badge_code}
                          </span>
                          <div>
                            <h4>{sec.label}</h4>
                            {sec.telugu_label && (
                              <span className="exam-year-sem-telugu">
                                {sec.telugu_label}
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="exam-year-sem-count">
                          {sec.items.length}{' '}
                          {sec.items.length === 1 ? 'Exam' : 'Exams'}
                          {courseGroup.isBtc
                            ? ` • ${batchDisplayLabel}`
                            : ''}{' '}
                          • {normalizedSelectedDate}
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
                                  {subsec.items.length === 1
                                    ? 'Exam'
                                    : 'Exams'}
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