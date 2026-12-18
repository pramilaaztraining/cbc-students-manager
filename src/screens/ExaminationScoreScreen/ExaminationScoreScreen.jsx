/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/ExaminationScoreScreen.jsx
 * @description Unified Examination Hub for Christ Bible College (CBC):
 *              - Step-by-step guided workflow banner for Faculty/Admin & Students
 *              - Live IST Exam Window badge (7:00 AM – 6:00 AM IST active window;
 *                locked 6:00 AM – 6:59 AM IST)
 *              - Reads courses, expandedCourseOptions, sections, subjects, and
 *                btcBatches from `useCurriculum()`, and merges live batches from
 *                `useBatches()` (`public.batches`) so dropdowns and schedules
 *                reflect database state without hardcoded batch exclusions
 *              - Delegates cleanly to ExaminerBatchSchedule, ExamQuestionManager,
 *                LiveExamPortal, and MasterScoreSheet
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useCurriculum } from '../../context/CurriculumContext';
import { useBatches } from '../../context/BatchesContext';
import {
  formatCanonicalYearSemLabel,
  getTodayDateString,
  isBtcCourse,
  isUnassignedBatchValue,
  normalizeYearSemKey,
} from './ExaminationHelpers';
import ExaminerBatchSchedule from './ExaminerBatchSchedule';
import LiveExamPortal from './LiveExamPortal';
import MasterScoreSheet from './MasterScoreSheet';
import ExamQuestionManager from './ExamQuestionManager';
import './ExaminationScoreScreen.css';

const START_MINUTE = 7 * 60; // 07:00 AM IST
const END_MINUTE = 6 * 60;   // 06:00 AM IST

export function getIstExamWindowStatus(now = new Date()) {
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

  const isOpen = totalMinutes >= START_MINUTE || totalMinutes < END_MINUTE;

  const formattedIstTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  return {
    isOpen,
    hour,
    minute,
    formattedIstTime: `${formattedIstTime} IST`,
  };
}

function normalizeTrackKey(raw) {
  const compact = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (!compact) return 'btc';
  if (compact === 'btc' || compact.includes('bibletraining')) return 'btc';
  if (compact.includes('dth') || compact.includes('bth')) return 'dth_bth';
  if (
    compact.includes('mdiv') ||
    compact.includes('mmin') ||
    compact.includes('mth')
  ) {
    return 'mdiv_mth';
  }
  return String(raw).trim().toLowerCase();
}

/**
 * Expands DB course rows into selectable course options while keeping
 * `track_key` pointing to the underlying curriculum track (`btc`, `dth_bth`,
 * `mdiv_mth`, or custom DB track).
 */
export function expandDbCoursesForPortal(rawCourses = [], expandedFromContext = []) {
  if (Array.isArray(expandedFromContext) && expandedFromContext.length > 0) {
    return expandedFromContext.map((item, idx) => {
      const tk = normalizeTrackKey(
        item.track_key || item.course_code || item.course_name
      );
      const optKey = String(item.option_key || item.track_key || idx)
        .trim()
        .toLowerCase();
      return {
        ...item,
        id: item.id ?? `${optKey}-${idx}`,
        option_key: optKey,
        track_key: tk,
        course_name: item.course_name || item.name || tk.toUpperCase(),
      };
    });
  }

  const options = [];
  const seen = new Set();

  const addOption = (baseCourse, optionKey, courseName, subtitle) => {
    const key = String(optionKey || courseName || '').trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    const tk = normalizeTrackKey(
      baseCourse?.track_key || baseCourse?.course_code || key
    );
    options.push({
      ...baseCourse,
      id: `${key}-${options.length}`,
      option_key: key,
      track_key: tk,
      course_name: courseName,
      subtitle: subtitle || baseCourse?.subtitle || '',
    });
  };

  (Array.isArray(rawCourses) ? rawCourses : []).forEach((c) => {
    const tk = normalizeTrackKey(c.track_key || c.course_code || c.course_name);
    const name = String(c.course_name || c.name || c.course_code || '').trim();
    const upper = name.toUpperCase();
    const compact = upper.replace(/[^A-Z0-9]/g, '');

    if (tk === 'dth_bth' || upper.includes('D.TH & B.TH')) {
      addOption(c, 'dth', 'D.Th', c.subtitle || 'Diploma in Theology');
      addOption(c, 'bth', 'B.Th', c.subtitle || 'Bachelor of Theology');
    } else if (
      tk === 'mdiv_mth' ||
      upper.includes('M.DIV & M.TH') ||
      upper.includes('M.MIN & M.TH')
    ) {
      addOption(
        c,
        'mdiv_mmin',
        'M.Min/M.Div',
        c.subtitle || 'Master of Ministry / Divinity'
      );
      addOption(c, 'mth', 'Mth', c.subtitle || 'Master of Theology');
    } else if (tk === 'mth' || compact === 'MTH' || upper === 'M.TH') {
      addOption(c, 'mth', 'Mth', c.subtitle || 'Master of Theology');
    } else if (
      tk === 'mdiv' ||
      tk === 'mmin' ||
      compact.includes('MMIN') ||
      compact.includes('MDIV')
    ) {
      addOption(
        c,
        'mdiv_mmin',
        'M.Min/M.Div',
        c.subtitle || 'Master of Ministry / Divinity'
      );
    } else {
      addOption(c, tk || name, name || tk.toUpperCase(), c.subtitle);
    }
  });

  return options;
}

export default function ExaminationScoreScreen({
  rows = [],
  ownStudentRecord = null,
  currentUser = null,
  authorizedApiFetch,
  canTakeExam = true,
}) {
  const curriculum = useCurriculum() || {};
  const { activeBatches = [] } = useBatches() || {};

  const courses = useMemo(
    () => (Array.isArray(curriculum.courses) ? curriculum.courses : []),
    [curriculum.courses]
  );
  const expandedCoursesFromCtx = useMemo(
    () =>
      Array.isArray(curriculum.expandedCourses)
        ? curriculum.expandedCourses
        : [],
    [curriculum.expandedCourses]
  );
  const subjects = useMemo(
    () => (Array.isArray(curriculum.subjects) ? curriculum.subjects : []),
    [curriculum.subjects]
  );
  const sections = useMemo(
    () => (Array.isArray(curriculum.sections) ? curriculum.sections : []),
    [curriculum.sections]
  );
  const dbBtcBatches = useMemo(
    () => (Array.isArray(curriculum.btcBatches) ? curriculum.btcBatches : []),
    [curriculum.btcBatches]
  );

  const userRole = String(
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = userRole === 'admin' || userRole === 'faculty';

  const [activeTab, setActiveTab] = useState(() =>
    isStaff ? 'schedule' : 'portal'
  );

  const [windowStatus, setWindowStatus] = useState(() =>
    getIstExamWindowStatus()
  );
  useEffect(() => {
    setWindowStatus(getIstExamWindowStatus());
    const timer = setInterval(() => {
      setWindowStatus(getIstExamWindowStatus());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedCourseOption, setSelectedCourseOption] = useState('btc');

  const [schedules, setSchedules] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);

  const {
    normalizedCourses,
    expandedCourseOptions,
    sectionsByTrack,
    subjectsByTrack,
  } = useMemo(() => {
    const seenTracks = new Map();
    courses.forEach((c) => {
      const tk = normalizeTrackKey(
        c.track_key || c.course_code || c.course_name
      );
      if (!tk || seenTracks.has(tk)) return;
      seenTracks.set(tk, {
        ...c,
        track_key: tk,
        course_name:
          c.course_name || c.name || c.course_code || tk.toUpperCase(),
      });
    });
    const courseList = Array.from(seenTracks.values());

    const expandedList = expandDbCoursesForPortal(
      courseList,
      expandedCoursesFromCtx
    );

    const secMap = {};
    const subMap = {};

    courseList.forEach((c) => {
      secMap[c.track_key] = [];
      subMap[c.track_key] = [];
    });

    const seenSecKeys = new Set();
    sections.forEach((sec) => {
      const tk = normalizeTrackKey(
        sec.track_key || sec.course_code || sec.course
      );
      if (tk === 'btc') return;
      const secKey = String(
        sec.section_key || sec.section_code || sec.id || ''
      ).trim();
      const rawLabel = String(
        sec.section_label || sec.label || secKey
      ).trim();
      const formattedLabel = formatCanonicalYearSemLabel(rawLabel);
      const canonicalSemKey = normalizeYearSemKey(formattedLabel);
      if (!secKey || !canonicalSemKey) return;
      const dedupToken = `${tk}::${canonicalSemKey}`;
      if (seenSecKeys.has(dedupToken)) return;
      seenSecKeys.add(dedupToken);

      if (!secMap[tk]) secMap[tk] = [];
      secMap[tk].push({
        ...sec,
        track_key: tk,
        section_key: secKey,
        badge_code:
          sec.badge_code || secKey.toUpperCase().replace('_', '-'),
        label: formattedLabel,
      });
    });

    if (secMap.btc) {
      secMap.btc = [
        {
          track_key: 'btc',
          section_key: 'btc_all',
          badge_code: 'BTC',
          label: 'Bible Training Course — All Subjects',
          telugu_label: 'బైబిల్ శిక్షణా కోర్సు • అన్ని సబ్జెక్టులు',
        },
      ];
    }

    const seenTrackSubjects = new Set();
    subjects.forEach((sub) => {
      const tk = normalizeTrackKey(
        sub.track_key || sub.course_code || sub.course
      );
      const rawName = sub.subject_name || sub.subject || sub.subject_key;
      const dedupKey = `${tk}::${String(rawName || '').trim().toLowerCase()}`;
      if (!rawName || seenTrackSubjects.has(dedupKey)) return;
      seenTrackSubjects.add(dedupKey);

      if (!subMap[tk]) subMap[tk] = [];
      const cleanSem = sub.semester
        ? formatCanonicalYearSemLabel(sub.semester)
        : '';
      subMap[tk].push({
        ...sub,
        track_key: tk,
        section_key:
          tk === 'btc'
            ? 'btc_all'
            : sub.section_key || sub.section_code || 'general',
        semester: cleanSem || sub.semester,
        subject_key: sub.subject_key || rawName,
        subject_name: rawName,
      });
    });

    return {
      normalizedCourses: courseList,
      expandedCourseOptions: expandedList,
      sectionsByTrack: secMap,
      subjectsByTrack: subMap,
    };
  }, [courses, expandedCoursesFromCtx, sections, subjects]);

  // Merges live batches from public.batches (BatchesContext), curriculum context, and BTC student records
  const availableBatches = useMemo(() => {
    const batchSet = new Set(['ALL']);
    const registerBatch = (rawBatch) => {
      const label =
        typeof rawBatch === 'string' ? rawBatch : rawBatch?.batch_name;
      const b = String(label || '').trim();
      if (!b || b.toUpperCase() === 'ALL') return;
      if (isUnassignedBatchValue(b)) return;
      batchSet.add(b);
    };

    activeBatches.forEach(registerBatch);
    dbBtcBatches.forEach(registerBatch);
    (Array.isArray(rows) ? rows : []).forEach((r) => {
      if (!isBtcCourse(r?.course)) return;
      registerBatch(r?.batch);
    });
    return Array.from(batchSet);
  }, [activeBatches, dbBtcBatches, rows]);

  useEffect(() => {
    if (selectedBatch !== 'ALL' && !availableBatches.includes(selectedBatch)) {
      setSelectedBatch('ALL');
    }
  }, [availableBatches, selectedBatch]);

  const allSubjectNames = useMemo(() => {
    const names = subjects
      .map((s) =>
        String(s.subject_name || s.subject || '')
          .trim()
          .toUpperCase()
      )
      .filter(Boolean);
    return names.length > 0 ? Array.from(new Set(names)) : [];
  }, [subjects]);

  const fetchSchedules = useCallback(async () => {
    if (!authorizedApiFetch || !selectedDate) return;
    setLoadingSchedules(true);
    try {
      const params = new URLSearchParams({
        date: selectedDate,
        ...(selectedBatch &&
          selectedBatch !== 'ALL' &&
          !isUnassignedBatchValue(selectedBatch)
          ? { batch: selectedBatch }
          : {}),
      });
      const res = await authorizedApiFetch(
        `/api/exams/schedule?${params.toString()}`
      );
      const data =
        typeof res?.json === 'function'
          ? await res.json().catch(() => ({}))
          : res;
      const list = Array.isArray(data?.schedules)
        ? data.schedules
        : Array.isArray(data)
          ? data
          : [];
      setSchedules(list);
    } catch (err) {
      console.error('Error loading exam schedules:', err);
    } finally {
      setLoadingSchedules(false);
    }
  }, [authorizedApiFetch, selectedDate, selectedBatch]);

  const fetchSubmissions = useCallback(async () => {
    if (!authorizedApiFetch) return;
    try {
      const res = await authorizedApiFetch('/api/exams/submissions');
      const data =
        typeof res?.json === 'function'
          ? await res.json().catch(() => ({}))
          : res;
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.submissions)
          ? data.submissions
          : [];
      setSubmissions(list);
    } catch (err) {
      console.error('Error loading submissions:', err);
    }
  }, [authorizedApiFetch]);

  useEffect(() => {
    fetchSchedules();
    fetchSubmissions();
  }, [fetchSchedules, fetchSubmissions]);

  const enabledCountToday = useMemo(
    () => schedules.filter((s) => Boolean(s.is_enabled)).length,
    [schedules]
  );

  const steps = isStaff
    ? [
      {
        id: 'schedule',
        stepNum: 'Step 1',
        title: 'Schedule & Enable Exams',
        subtitle: `${enabledCountToday} active for ${selectedDate}`,
      },
      {
        id: 'questions',
        stepNum: 'Step 2',
        title: 'Question Bank & Keys',
        subtitle: `${allSubjectNames.length} subjects configured`,
      },
      {
        id: 'portal',
        stepNum: 'Step 3',
        title: 'Live Exam Portal',
        subtitle: 'Preview & test live paper',
      },
      {
        id: 'scores',
        stepNum: 'Step 4',
        title: 'Master Score Sheet',
        subtitle: `${submissions.length} submissions recorded`,
      },
    ]
    : [
      {
        id: 'portal',
        stepNum: 'Step 1',
        title: 'Take Live Exam',
        subtitle: `${enabledCountToday} enabled today`,
      },
      {
        id: 'scores',
        stepNum: 'Step 2',
        title: 'My Exam Scores & PDFs',
        subtitle: 'View grades & answer sheets',
      },
    ];

  return (
    <div className="cbc-exam-hub">
      <header className="cbc-exam-hero">
        <div className="cbc-exam-hero-copy">
          <span className="cbc-exam-hero-kicker">
            CHRIST BIBLE COLLEGE • EXAMINATION &amp; ASSESSMENT SUITE
          </span>
          <h1 className="cbc-exam-hero-title">
            Online Examination &amp; Academic Score Portal
          </h1>
          <p className="cbc-exam-hero-subtitle">
            Follow the guided steps below to schedule today’s papers, manage
            bilingual question banks, or review student scorecards.
          </p>
        </div>

        <div className="cbc-exam-hero-status-box">
          <span
            className={`cbc-ist-status-pill ${windowStatus.isOpen ? 'is-open' : 'is-closed'
              }`}
          >
            <span className="cbc-ist-dot" />
            {windowStatus.isOpen
              ? 'Active Exam Window (7:00 AM – 6:00 AM IST)'
              : 'Window Locked (6:00 AM – 7:00 AM IST)'}
          </span>
          <span className="cbc-ist-clock">
            Current Time: <strong>{windowStatus.formattedIstTime}</strong> • Date:{' '}
            <strong>{selectedDate}</strong>
          </span>
        </div>
      </header>

      <nav className="cbc-exam-stepper" aria-label="Examination workflow steps">
        {steps.map((step) => {
          const isCurrent = activeTab === step.id;
          return (
            <button
              key={step.id}
              type="button"
              className={`cbc-step-card ${isCurrent ? 'is-active' : ''}`}
              onClick={() => setActiveTab(step.id)}
            >
              <div className="cbc-step-top">
                <span className="cbc-step-badge">{step.stepNum}</span>
                {isCurrent && (
                  <span className="cbc-step-active-tag">Current</span>
                )}
              </div>
              <div className="cbc-step-title">{step.title}</div>
              <div className="cbc-step-sub">{step.subtitle}</div>
            </button>
          );
        })}
      </nav>

      <main className="cbc-exam-stage">
        {activeTab === 'schedule' && isStaff && (
          <ExaminerBatchSchedule
            currentUser={currentUser}
            courses={normalizedCourses}
            sectionsByTrack={sectionsByTrack}
            subjectsByTrack={subjectsByTrack}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            selectedBatch={selectedBatch}
            setSelectedBatch={setSelectedBatch}
            availableBatches={availableBatches}
            schedules={schedules}
            loadingData={loadingSchedules}
            authorizedApiFetch={authorizedApiFetch}
            onRefreshSchedules={fetchSchedules}
          />
        )}

        {activeTab === 'questions' && isStaff && (
          <ExamQuestionManager
            subjects={allSubjectNames}
            authorizedApiFetch={authorizedApiFetch}
          />
        )}

        {activeTab === 'portal' && (
          <>
            {!isStaff && !canTakeExam && (
              <div className="cbc-exam-eligibility-banner" role="alert">
                ⚠️ Exam access requires status{' '}
                <strong>Exam Eligible / పరీక్షకు అర్హులు</strong> (Current:{' '}
                <strong>
                  {ownStudentRecord?.admission_status_en || 'Pending Admission'}
                </strong>
                ).
              </div>
            )}
            <LiveExamPortal
              currentUser={currentUser}
              studentProfile={ownStudentRecord}
              courses={normalizedCourses}
              courseOptions={expandedCourseOptions}
              sectionsByTrack={sectionsByTrack}
              subjectsByTrack={subjectsByTrack}
              selectedCourseTrack={selectedCourseOption}
              onCourseTrackChange={setSelectedCourseOption}
              schedules={schedules}
              submissions={submissions}
              authorizedApiFetch={authorizedApiFetch}
              onExamSubmitted={fetchSubmissions}
            />
          </>
        )}

        {activeTab === 'scores' && (
          <MasterScoreSheet
            currentUser={currentUser}
            studentProfile={ownStudentRecord}
            courses={normalizedCourses}
            sectionsByTrack={sectionsByTrack}
            subjectsByTrack={subjectsByTrack}
            submissions={submissions}
            students={rows}
            availableBatches={availableBatches}
            selectedCourseTrack={selectedCourseOption}
            onCourseChange={setSelectedCourseOption}
            onRefresh={fetchSubmissions}
          />
        )}
      </main>
    </div>
  );
}