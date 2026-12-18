/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/LiveExamPortal.jsx
 * @description Student & Staff Live Examination Portal.
 *              - Builds course options from DB `courses` / `courseOptions`
 *                (expanding `D.Th & B.Th` -> `D.Th`, `B.Th` and `mdiv_mth` ->
 *                `M.Min / M.Div`, `M.Th` while mapping both to `track_key: 'mdiv_mth'`)
 *                with guaranteed-unique React keys.
 *              - Enforces BTC-only batch display: omits `ALL BATCHES` pill
 *                text and batch values for all non-BTC courses.
 *              - When BTC is selected: displays "BTC SECTION:" with
 *                `ALL SECTIONS`, `OT`, `Life of Christ`, and `NT`.
 *              - For all non-BTC courses: displays "YEAR / SEM:" with
 *                `ALL SEMESTERS` plus deduplicated Year/Semester options.
 *              - Enforces active exam window: 7:00 AM – 6:00 AM IST
 *                (locked only during 6:00 AM – 6:59 AM IST).
 *              - Supports inline expandable Live Question Paper accordion.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  calculatePercentage,
  findScheduleForSubject,
  findSubmissionForSubject,
  findUnansweredQuestions,
  formatCanonicalYearSemLabel,
  formatStudentFullName,
  getExamWindowStatus,
  getTodayDateString,
  isBtcCourse,
  normalizeYearSemKey,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import { exportStudentAnswerSheetPdf } from './ExamAnswerSheetPdf';
import './LiveExamPortal.css';

const EXAM_DURATION_SECONDS = 30 * 60;

const BTC_DIVISIONS = [
  {
    key: 'OT',
    optionLabel: 'OT',
    badge_code: 'OT',
    label: 'Old Testament',
    telugu_label: 'పాత నిబంధన',
    tone: 'amber',
  },
  {
    key: 'LIFE_OF_CHRIST',
    optionLabel: 'Life of Christ',
    badge_code: 'LIFE OF CHRIST',
    label: 'Life of Christ',
    telugu_label: 'క్రీస్తు జీవిత చరిత్ర',
    tone: 'teal',
  },
  {
    key: 'NT',
    optionLabel: 'NT',
    badge_code: 'NT',
    label: 'New Testament',
    telugu_label: 'కొత్త నిబంధన',
    tone: 'blue',
  },
];

const SECTION_TELUGU_FALLBACKS = {
  y1_s1: 'మొదటి సంవత్సరం • మొదటి సెమిస్టర్',
  y1_s2: 'మొదటి సంవత్సరం • రెండవ సెమిస్టర్',
  y2_s1: 'రెండవ సంవత్సరం • మొదటి సెమిస్టర్',
  y2_s2: 'రెండవ సంవత్సరం • రెండవ సెమిస్టర్',
};

const toCompactToken = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const hasSameId = (leftId, rightId) => {
  if (leftId == null || rightId == null) return false;
  const l = String(leftId).trim();
  const r = String(rightId).trim();
  return Boolean(l && r && l === r);
};

const resolveBtcDivisionKey = (sub) => {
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

const formatCountdown = (totalSeconds) => {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

async function parseApiFetchResponse(res) {
  if (typeof res?.json === 'function') {
    return await res.json().catch(() => ({}));
  }
  return res || {};
}

function buildPortalCourseOptions(courses = [], providedOptions = []) {
  if (Array.isArray(providedOptions) && providedOptions.length > 0) {
    const seen = new Set();
    return providedOptions
      .map((opt, idx) => {
        const optionKey = String(
          opt.option_key || opt.track_key || opt.course_name || idx
        )
          .trim()
          .toLowerCase();
        const trackKey = String(opt.track_key || optionKey)
          .trim()
          .toLowerCase();
        const label = String(opt.course_name || trackKey.toUpperCase()).trim();
        return {
          ...opt,
          reactKey: `${optionKey}-${opt.id ?? idx}`,
          option_key: optionKey,
          track_key: trackKey,
          course_name: label,
        };
      })
      .filter((opt) => {
        if (!opt.option_key || seen.has(opt.option_key)) return false;
        seen.add(opt.option_key);
        return true;
      });
  }

  const list = [];
  const seen = new Set();

  const add = (baseCourse, optionKey, trackKey, label) => {
    const key = String(optionKey || '').trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push({
      ...baseCourse,
      reactKey: `${key}-${baseCourse?.id ?? list.length}`,
      option_key: key,
      track_key: String(trackKey || key).toLowerCase(),
      course_name: label,
    });
  };

  (Array.isArray(courses) ? courses : []).forEach((c) => {
    const tk = String(c.track_key || c.course_code || '').toLowerCase();
    const name = String(c.course_name || c.name || c.course_code || '').trim();
    const upper = name.toUpperCase();
    const compact = upper.replace(/[^A-Z0-9]/g, '');

    if (tk === 'dth_bth' || upper.includes('D.TH & B.TH')) {
      add(c, 'dth', 'dth_bth', 'D.Th');
      add(c, 'bth', 'dth_bth', 'B.Th');
    } else if (
      tk === 'mdiv_mth' ||
      upper.includes('M.DIV & M.TH') ||
      upper.includes('M.MIN & M.TH')
    ) {
      add(c, 'mdiv_mmin', 'mdiv_mth', 'M.Min / M.Div');
      add(c, 'mth', 'mdiv_mth', 'M.Th');
    } else if (tk === 'mth' || compact === 'MTH' || upper === 'M.TH') {
      add(c, 'mth', 'mdiv_mth', 'M.Th');
    } else if (
      tk === 'mdiv' ||
      tk === 'mmin' ||
      compact.includes('MMIN') ||
      compact.includes('MDIV')
    ) {
      add(c, 'mdiv_mmin', 'mdiv_mth', 'M.Min / M.Div');
    } else if (tk) {
      add(c, tk, tk, name || tk.toUpperCase());
    }
  });

  return list;
}

export default function LiveExamPortal({
  currentUser,
  studentProfile,
  courses = [],
  courseOptions = [],
  sectionsByTrack = {},
  subjectsByTrack = {},
  selectedCourseTrack = 'ALL',
  onCourseTrackChange,
  schedules = [],
  submissions = [],
  authorizedApiFetch,
  onExamSubmitted,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const [now, setNow] = useState(() => new Date());
  const [enabledTodayOnly, setEnabledTodayOnly] = useState(false);

  const [selectedBtcDivision, setSelectedBtcDivision] = useState('ALL');
  const [selectedYearSemKey, setSelectedYearSemKey] = useState('ALL');

  const [expandedSubjectKey, setExpandedSubjectKey] = useState('');
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(EXAM_DURATION_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [examError, setExamError] = useState('');
  const [latestResult, setLatestResult] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!expandedSubjectKey || loadingQuestions || submitting) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [expandedSubjectKey, loadingQuestions, submitting]);

  const todayDate = getTodayDateString();

  const portalCourseOptions = useMemo(
    () => buildPortalCourseOptions(courses, courseOptions),
    [courses, courseOptions]
  );

  const activeCourseOptionObj = useMemo(() => {
    if (portalCourseOptions.length === 0) return null;

    if (!isStaff && studentProfile?.course) {
      const resolvedTrack = resolveCourseTrackKey(studentProfile.course, courses);
      const compactStu = toCompactToken(studentProfile.course);
      const byStuLabel = portalCourseOptions.find(
        (opt) => toCompactToken(opt.course_name) === compactStu
      );
      if (byStuLabel) return byStuLabel;
      const byStuTrack = portalCourseOptions.find(
        (opt) => opt.track_key === String(resolvedTrack || '').toLowerCase()
      );
      if (byStuTrack) return byStuTrack;
    }

    if (selectedCourseTrack && selectedCourseTrack !== 'ALL') {
      const target = String(selectedCourseTrack).trim().toLowerCase();
      const exactOpt = portalCourseOptions.find(
        (opt) => opt.option_key === target || opt.track_key === target
      );
      if (exactOpt) return exactOpt;
    }

    return portalCourseOptions[0];
  }, [
    portalCourseOptions,
    isStaff,
    studentProfile?.course,
    courses,
    selectedCourseTrack,
  ]);

  const selectedOptionKey = activeCourseOptionObj?.option_key || 'btc';
  const effectiveTrackKey = String(
    activeCourseOptionObj?.track_key || selectedOptionKey || 'btc'
  ).toLowerCase();

  const activeCourseObj = useMemo(() => {
    return (
      courses.find(
        (c) => String(c.track_key || '').toLowerCase() === effectiveTrackKey
      ) ||
      activeCourseOptionObj ||
      null
    );
  }, [courses, effectiveTrackKey, activeCourseOptionObj]);

  const isBtcProgram = useMemo(() => {
    if (!isStaff && studentProfile?.course) {
      return isBtcCourse(studentProfile.course);
    }
    return (
      isBtcCourse(effectiveTrackKey) ||
      isBtcCourse(activeCourseOptionObj?.course_name) ||
      isBtcCourse(activeCourseObj?.course_name)
    );
  }, [
    isStaff,
    studentProfile?.course,
    effectiveTrackKey,
    activeCourseOptionObj?.course_name,
    activeCourseObj?.course_name,
  ]);

  useEffect(() => {
    setSelectedBtcDivision('ALL');
    setSelectedYearSemKey('ALL');
    setExpandedSubjectKey('');
    setQuestions([]);
    setAnswers({});
    setExamError('');
    setLatestResult(null);
  }, [selectedOptionKey, effectiveTrackKey, isBtcProgram]);

  const studentBatch = useMemo(() => {
    if (!isBtcProgram) return 'ALL';
    return String(studentProfile?.batch || 'ALL').trim() || 'ALL';
  }, [isBtcProgram, studentProfile?.batch]);

  const studentSubmissions = useMemo(() => {
    if (isStaff) return submissions;
    const targetEmail = (
      studentProfile?.email ||
      currentUser?.email ||
      ''
    )
      .trim()
      .toLowerCase();
    return submissions.filter((sub) => {
      if (hasSameId(studentProfile?.id, sub.student_id)) {
        return true;
      }
      const subEmail = String(sub.email || sub.student_email || '')
        .trim()
        .toLowerCase();
      if (targetEmail && subEmail && subEmail === targetEmail) {
        return true;
      }
      return false;
    });
  }, [isStaff, submissions, studentProfile, currentUser]);

  const trackSubjects = useMemo(() => {
    return Array.isArray(subjectsByTrack[effectiveTrackKey])
      ? subjectsByTrack[effectiveTrackKey]
      : [];
  }, [subjectsByTrack, effectiveTrackKey]);

  const trackSections = useMemo(() => {
    return Array.isArray(sectionsByTrack[effectiveTrackKey])
      ? sectionsByTrack[effectiveTrackKey]
      : [];
  }, [sectionsByTrack, effectiveTrackKey]);

  const availableYearSemOptions = useMemo(() => {
    const optionsMap = new Map();

    const registerOption = (rawLabel, fallbackKey = '') => {
      const formattedLabel = formatCanonicalYearSemLabel(rawLabel || fallbackKey);
      const canonicalKey = normalizeYearSemKey(formattedLabel);
      if (
        !canonicalKey ||
        canonicalKey === 'all semesters' ||
        optionsMap.has(canonicalKey)
      ) {
        return;
      }
      optionsMap.set(canonicalKey, {
        value: canonicalKey,
        label: formattedLabel,
      });
    };

    trackSections.forEach((sec) => {
      registerOption(sec?.label, sec?.section_key);
    });

    trackSubjects.forEach((sub) => {
      registerOption(sub?.semester || sub?.section_label, sub?.section_key);
    });

    return Array.from(optionsMap.values());
  }, [trackSections, trackSubjects]);

  const courseGroupLayout = useMemo(() => {
    if (trackSubjects.length === 0) return null;

    const enrichSubject = (sub) => {
      const sched = findScheduleForSubject(
        schedules,
        sub,
        isBtcProgram ? studentBatch : 'ALL',
        todayDate
      );
      const submission = findSubmissionForSubject(studentSubmissions, sub);
      const windowStatus = getExamWindowStatus(
        sched?.exam_date || todayDate,
        Boolean(sched?.is_enabled),
        now
      );
      return {
        ...sub,
        btcDivisionKey: resolveBtcDivisionKey(sub),
        scheduleRow: sched,
        submissionRow: submission,
        windowStatus,
      };
    };

    const allEnriched = trackSubjects.map(enrichSubject);

    const filteredSubjects = allEnriched.filter((sub) => {
      if (enabledTodayOnly && !sub.windowStatus.isOpen) {
        return false;
      }
      if (isBtcProgram) {
        if (
          selectedBtcDivision !== 'ALL' &&
          sub.btcDivisionKey !== selectedBtcDivision
        ) {
          return false;
        }
      } else if (selectedYearSemKey !== 'ALL') {
        const subSemKey = normalizeYearSemKey(
          sub.semester || sub.section_label || sub.section_key || ''
        );
        const subSecKey = normalizeYearSemKey(sub.section_key || '');
        if (subSemKey !== selectedYearSemKey && subSecKey !== selectedYearSemKey) {
          return false;
        }
      }
      return true;
    });

    const totalCredits = filteredSubjects.reduce(
      (sum, s) => sum + (Number(s.credit_hours) || 0),
      0
    );

    const courseBadgeText =
      activeCourseOptionObj?.course_name ||
      activeCourseObj?.course_name ||
      effectiveTrackKey.toUpperCase();

    const courseBannerTitle = isBtcProgram
      ? `${filteredSubjects.length} Core Foundation ${filteredSubjects.length === 1 ? 'Subject' : 'Subjects'
      }`
      : totalCredits > 0
        ? `${activeCourseOptionObj?.subtitle ||
        activeCourseObj?.subtitle ||
        activeCourseObj?.title ||
        `${courseBadgeText} Curriculum`
        } — ${filteredSubjects.length} ${filteredSubjects.length === 1 ? 'Subject' : 'Subjects'
        } (${totalCredits} Credits)`
        : activeCourseOptionObj?.subtitle ||
        activeCourseObj?.subtitle ||
        activeCourseObj?.title ||
        `${courseBadgeText} Curriculum`;

    const batchPillText = isBtcProgram
      ? studentBatch === 'ALL'
        ? 'ALL BATCHES'
        : studentBatch
      : '';

    let sectionCards = [];

    if (isBtcProgram) {
      const divisionsToRender =
        selectedBtcDivision === 'ALL'
          ? BTC_DIVISIONS
          : BTC_DIVISIONS.filter((d) => d.key === selectedBtcDivision);

      sectionCards = divisionsToRender
        .map((div) => ({
          key: div.key,
          badge_code: div.badge_code,
          tone: div.tone,
          label: div.label,
          telugu_label: div.telugu_label,
          items: filteredSubjects.filter((s) => s.btcDivisionKey === div.key),
        }))
        .filter((sec) => sec.items.length > 0);
    } else if (trackSections.length > 0) {
      const knownKeys = new Set(
        trackSections.map((s) => normalizeYearSemKey(s.section_key || s.label))
      );

      sectionCards = trackSections
        .map((sec) => {
          const secKeyLower = String(sec.section_key || '').toLowerCase();
          const secNormKey = normalizeYearSemKey(sec.label || sec.section_key);
          const cleanLabel = formatCanonicalYearSemLabel(
            sec.label || sec.section_key
          );
          return {
            key: sec.section_key,
            badge_code:
              sec.badge_code ||
              String(sec.section_key || 'SEM')
                .toUpperCase()
                .replace('_', '-'),
            tone: 'teal',
            label: cleanLabel,
            telugu_label:
              sec.telugu_label || SECTION_TELUGU_FALLBACKS[secKeyLower] || '',
            items: filteredSubjects.filter((s) => {
              const sSemKey = normalizeYearSemKey(
                s.semester || s.section_label || s.section_key || ''
              );
              const sSecKey = normalizeYearSemKey(s.section_key || '');
              return (
                s.section_key === sec.section_key ||
                sSemKey === secNormKey ||
                sSecKey === secNormKey
              );
            }),
          };
        })
        .filter((sec) => sec.items.length > 0);

      const unmapped = filteredSubjects.filter((s) => {
        const sSemKey = normalizeYearSemKey(
          s.semester || s.section_label || s.section_key || ''
        );
        const sSecKey = normalizeYearSemKey(s.section_key || '');
        return !knownKeys.has(sSecKey) && !knownKeys.has(sSemKey);
      });
      if (unmapped.length > 0) {
        sectionCards.push({
          key: 'general_subjects',
          badge_code: 'GEN',
          tone: 'teal',
          label: 'General Subjects',
          telugu_label: '',
          items: unmapped,
        });
      }
    } else if (filteredSubjects.length > 0) {
      sectionCards = [
        {
          key: 'all_subjects',
          badge_code: effectiveTrackKey.toUpperCase(),
          tone: 'blue',
          label: `${courseBadgeText} Subjects`,
          telugu_label: '',
          items: filteredSubjects,
        },
      ];
    }

    return {
      trackKey: effectiveTrackKey,
      courseBadgeText,
      courseBannerTitle,
      totalSubjects: filteredSubjects.length,
      batchPillText,
      sectionCards,
    };
  }, [
    trackSubjects,
    trackSections,
    activeCourseOptionObj,
    activeCourseObj,
    effectiveTrackKey,
    isBtcProgram,
    schedules,
    studentBatch,
    todayDate,
    studentSubmissions,
    now,
    selectedBtcDivision,
    selectedYearSemKey,
    enabledTodayOnly,
  ]);

  const handleToggleExamAccordion = useCallback(
    async (subjectObj) => {
      const subKey = subjectObj.subject_key || subjectObj.subject_name;

      if (expandedSubjectKey === subKey) {
        setExpandedSubjectKey('');
        setQuestions([]);
        setAnswers({});
        setExamError('');
        return;
      }

      setExamError('');
      setLatestResult(null);
      setAnswers({});
      setSecondsLeft(EXAM_DURATION_SECONDS);
      setLoadingQuestions(true);
      setExpandedSubjectKey(subKey);

      try {
        const query = new URLSearchParams({
          subject: subjectObj.subject_name,
        });
        if (isBtcProgram && studentBatch !== 'ALL') {
          query.set('batch', studentBatch);
        }

        const res = await authorizedApiFetch(
          `/api/exams/questions?${query.toString()}`
        );
        const data = await parseApiFetchResponse(res);

        if (res?.ok === false || data?.error) {
          throw new Error(data.error || 'Failed to load exam questions.');
        }

        const loadedQuestions = Array.isArray(data)
          ? data
          : Array.isArray(data?.questions)
            ? data.questions
            : [];
        setQuestions(loadedQuestions);
      } catch (err) {
        console.error('Error loading exam questions:', err);
        setExamError(err?.message || 'Unable to load exam questions.');
      } finally {
        setLoadingQuestions(false);
      }
    },
    [expandedSubjectKey, authorizedApiFetch, isBtcProgram, studentBatch]
  );

  const handleSelectOption = (qKey, optionLetter) => {
    setExamError('');
    setAnswers((prev) => ({
      ...prev,
      [qKey]: optionLetter,
    }));
  };

  const handleSubmitExam = async (e, subjectObj) => {
    e.preventDefault();
    if (!subjectObj || submitting) return;

    const check = findUnansweredQuestions(questions, answers);
    if (!check.allAnswered) {
      setExamError(
        `Please answer all questions before submitting. Unanswered: Q${check.unansweredNumbers.join(
          ', Q'
        )}`
      );
      return;
    }

    setSubmitting(true);
    setExamError('');

    const candidateName =
      formatStudentFullName(studentProfile) ||
      currentUser?.full_name ||
      currentUser?.email ||
      'Student';

    const payload = {
      student_id: studentProfile?.id || null,
      student_name: candidateName,
      email: studentProfile?.email || currentUser?.email || '',
      course:
        studentProfile?.course ||
        activeCourseOptionObj?.course_name ||
        activeCourseObj?.course_name ||
        '',
      batch: isBtcProgram ? studentBatch : '',
      subject: subjectObj.subject_name,
      exam_date: todayDate,
      answers,
    };

    try {
      const res = await authorizedApiFetch('/api/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await parseApiFetchResponse(res);

      if (res?.ok === false || data?.error) {
        throw new Error(data.error || 'Failed to submit examination.');
      }

      setLatestResult(data?.submission || data);
      setExpandedSubjectKey('');
      setQuestions([]);
      setAnswers({});
      await onExamSubmitted?.();
    } catch (err) {
      console.error('Error submitting exam:', err);
      setExamError(err?.message || 'Network error while submitting exam.');
    } finally {
      setSubmitting(false);
    }
  };

  const toolbarBatchLabel = isBtcProgram
    ? studentBatch === 'ALL'
      ? 'ALL BATCHES'
      : studentBatch
    : activeCourseOptionObj?.course_name ||
    activeCourseObj?.course_name ||
    effectiveTrackKey.toUpperCase();

  return (
    <div className="live-exam-flat-wrap">
      <div className="live-exam-toolbar-card">
        <div>
          <span className="live-exam-eyebrow">
            STUDENT LIVE EXAMINATION PORTAL
          </span>
          <h3 className="live-exam-toolbar-title">
            Available Exams for Today ({todayDate}) • {toolbarBatchLabel}
          </h3>
          <p className="live-exam-subtext">
            Exam links are active from 7:00 AM through 6:00 AM IST (locked only
            between 6:00 AM and 7:00 AM IST).
          </p>
        </div>

        <div className="live-exam-filter-bar">
          <label className="live-exam-checkbox-pill">
            <input
              type="checkbox"
              checked={enabledTodayOnly}
              onChange={(e) => setEnabledTodayOnly(e.target.checked)}
            />
            <span>ENABLED TODAY ONLY</span>
          </label>

          {isStaff && portalCourseOptions.length > 0 && (
            <div className="live-exam-select-pill">
              <label htmlFor="portal-course-filter">COURSE:</label>
              <select
                id="portal-course-filter"
                value={selectedOptionKey}
                onChange={(e) => onCourseTrackChange?.(e.target.value)}
              >
                {portalCourseOptions.map((opt) => (
                  <option key={opt.reactKey} value={opt.option_key}>
                    {opt.course_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isBtcProgram ? (
            <div className="live-exam-select-pill">
              <label htmlFor="portal-btc-division-filter">BTC SECTION:</label>
              <select
                id="portal-btc-division-filter"
                value={selectedBtcDivision}
                onChange={(e) => setSelectedBtcDivision(e.target.value)}
              >
                <option value="ALL">ALL SECTIONS</option>
                {BTC_DIVISIONS.map((div) => (
                  <option key={div.key} value={div.key}>
                    {div.optionLabel}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="live-exam-select-pill">
              <label htmlFor="portal-sem-filter">YEAR / SEM:</label>
              <select
                id="portal-sem-filter"
                value={selectedYearSemKey}
                onChange={(e) => setSelectedYearSemKey(e.target.value)}
              >
                <option value="ALL">ALL SEMESTERS</option>
                {availableYearSemOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {latestResult && (
        <div className="live-exam-result-banner">
          <div>
            <strong>✓ Exam Submitted: {latestResult.subject}</strong>
            <span>
              {' '}
              — Score: {latestResult.score} / {latestResult.total_marks} (
              {calculatePercentage(latestResult.score, latestResult.total_marks)}
              %)
            </span>
          </div>
          <button
            type="button"
            className="live-exam-pdf-btn"
            onClick={() =>
              exportStudentAnswerSheetPdf({
                studentName:
                  latestResult.student_name ||
                  formatStudentFullName(studentProfile) ||
                  'Student',
                email: latestResult.email || studentProfile?.email || '',
                batch: isBtcProgram ? studentBatch : '',
                course:
                  studentProfile?.course ||
                  activeCourseOptionObj?.course_name ||
                  activeCourseObj?.course_name ||
                  '',
                subject: latestResult.subject,
                examDate: latestResult.exam_date || todayDate,
                score: latestResult.score,
                totalMarks: latestResult.total_marks,
                breakdown: Array.isArray(latestResult.answers_breakdown)
                  ? latestResult.answers_breakdown
                  : [],
              })
            }
          >
            📄 Download Answer Sheet PDF
          </button>
        </div>
      )}

      {!courseGroupLayout || courseGroupLayout.sectionCards.length === 0 ? (
        <div className="exam-empty-box">
          {enabledTodayOnly
            ? 'No exams are currently enabled for today. Uncheck "ENABLED TODAY ONLY" to view all subjects.'
            : 'No subjects match the selected filter.'}
        </div>
      ) : (
        <div
          className={`live-exam-course-wrapper track-${courseGroupLayout.trackKey}`}
        >
          <div className="live-exam-course-header">
            <div className="live-exam-course-header-left">
              <span className="live-exam-course-badge">
                {courseGroupLayout.courseBadgeText}
              </span>
              <h3 className="live-exam-course-title">
                {courseGroupLayout.courseBannerTitle}
              </h3>
            </div>

            <span className="live-exam-course-total-pill">
              {courseGroupLayout.totalSubjects}{' '}
              {courseGroupLayout.totalSubjects === 1 ? 'Subject' : 'Subjects'}
            </span>
          </div>

          <div className="live-exam-sections-stack">
            {courseGroupLayout.sectionCards.map((sec) => (
              <div key={sec.key} className="live-exam-section-block">
                <div className="live-exam-section-header">
                  <div className="live-exam-section-header-left">
                    <span
                      className={`live-exam-section-pill tone-${sec.tone}`}
                    >
                      {sec.badge_code}
                    </span>
                    <div className="live-exam-section-titles">
                      <h4>{sec.label}</h4>
                      {sec.telugu_label && (
                        <span className="live-exam-section-telugu">
                          {sec.telugu_label}
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="live-exam-section-count-pill">
                    {sec.items.length}{' '}
                    {sec.items.length === 1 ? 'Exam' : 'Exams'}
                    {courseGroupLayout.batchPillText
                      ? ` • ${courseGroupLayout.batchPillText}`
                      : ''}{' '}
                    • {todayDate}
                  </span>
                </div>

                <div className="live-exam-subjects-rows">
                  {sec.items.map((sub, idx) => {
                    const subKey = sub.subject_key || sub.subject_name;
                    const subRec = sub.submissionRow;
                    const isCompleted = Boolean(subRec);
                    const isOpen = !isCompleted && sub.windowStatus.isOpen;
                    const isExpanded = expandedSubjectKey === subKey;
                    const progress = isExpanded
                      ? findUnansweredQuestions(questions, answers)
                      : null;

                    return (
                      <div
                        key={subKey || `${sec.key}-${idx}`}
                        className={`live-exam-subject-card ${isExpanded
                            ? 'is-expanded'
                            : isCompleted
                              ? 'is-completed'
                              : isOpen
                                ? 'is-open'
                                : 'is-locked'
                          }`}
                      >
                        <div className="live-exam-subject-row">
                          <div className="live-exam-row-subject">
                            <span className="live-exam-row-name">
                              {String(sub.subject_name || '').toUpperCase()}
                            </span>

                            {Number(sub.credit_hours) > 0 && (
                              <span className="live-exam-credit-tag">
                                {sub.credit_hours} Credits
                              </span>
                            )}

                            {isExpanded && progress && (
                              <>
                                <span className="live-exam-answered-pill">
                                  {progress.answeredCount}/
                                  {progress.totalQuestions} Answered
                                </span>
                                <span
                                  className={`live-exam-timer-pill ${secondsLeft <= 300 ? 'is-urgent' : ''
                                    }`}
                                >
                                  ⏱️ {formatCountdown(secondsLeft)}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="live-exam-row-controls">
                            {isExpanded ? (
                              <button
                                type="button"
                                className="live-exam-start-btn hide-exam"
                                onClick={() => handleToggleExamAccordion(sub)}
                                disabled={submitting}
                              >
                                Hide Exam
                              </button>
                            ) : isCompleted ? (
                              <>
                                <span className="live-exam-score-badge">
                                  ✓ Completed: {subRec.score}/
                                  {subRec.total_marks} (
                                  {calculatePercentage(
                                    subRec.score,
                                    subRec.total_marks
                                  )}
                                  %)
                                </span>
                                <button
                                  type="button"
                                  className="live-exam-pdf-btn"
                                  onClick={() =>
                                    exportStudentAnswerSheetPdf({
                                      studentName:
                                        subRec.student_name ||
                                        formatStudentFullName(studentProfile) ||
                                        'Student',
                                      email:
                                        subRec.email ||
                                        studentProfile?.email ||
                                        '',
                                      batch: isBtcProgram ? studentBatch : '',
                                      course:
                                        studentProfile?.course ||
                                        activeCourseOptionObj?.course_name ||
                                        activeCourseObj?.course_name ||
                                        '',
                                      subject:
                                        subRec.subject || sub.subject_name,
                                      examDate: subRec.exam_date || todayDate,
                                      score: subRec.score,
                                      totalMarks: subRec.total_marks,
                                      breakdown: Array.isArray(
                                        subRec.answers_breakdown
                                      )
                                        ? subRec.answers_breakdown
                                        : [],
                                    })
                                  }
                                >
                                  📄 Answer Sheet PDF
                                </button>
                              </>
                            ) : isOpen ? (
                              <>
                                <span className="live-exam-window-badge is-live">
                                  {sub.windowStatus.badgeText}
                                </span>
                                <button
                                  type="button"
                                  className="live-exam-start-btn enabled"
                                  onClick={() => handleToggleExamAccordion(sub)}
                                >
                                  Start Exam
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="live-exam-locked-pill">
                                  {sub.windowStatus.badgeText}
                                </span>
                                {isStaff && (
                                  <button
                                    type="button"
                                    className="live-exam-start-btn staff-preview"
                                    onClick={() =>
                                      handleToggleExamAccordion(sub)
                                    }
                                  >
                                    Preview Exam
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="live-exam-inline-drawer">
                            {examError && (
                              <div className="exam-alert-error" role="alert">
                                {examError}
                              </div>
                            )}

                            {loadingQuestions ? (
                              <div className="exam-empty-box">
                                Loading question paper...
                              </div>
                            ) : questions.length === 0 ? (
                              <div className="exam-empty-box">
                                No questions have been configured for{' '}
                                {sub.subject_name} yet.
                              </div>
                            ) : (
                              <form
                                onSubmit={(e) => handleSubmitExam(e, sub)}
                                className="live-exam-questions-form"
                              >
                                <div className="live-exam-paper-subbar">
                                  <span className="live-exam-paper-label">
                                    LIVE QUESTION PAPER — {sub.subject_name} (
                                    {courseGroupLayout.courseBadgeText}) •{' '}
                                    {progress?.answeredCount || 0}/
                                    {questions.length} Selected
                                  </span>

                                  <button
                                    type="submit"
                                    className="live-exam-submit-btn"
                                    disabled={submitting}
                                  >
                                    {submitting
                                      ? 'Submitting...'
                                      : 'Submit All Answers →'}
                                  </button>
                                </div>

                                {questions.map((q, qIdx) => {
                                  const qKey =
                                    q?.id ?? q?.question_number ?? qIdx;
                                  const selectedVal =
                                    answers[qKey] ??
                                    answers[String(qKey)] ??
                                    '';
                                  const rawText = String(
                                    q.question_text || q.question || ''
                                  );
                                  const lines = rawText
                                    .split('\n')
                                    .map((l) => l.trim())
                                    .filter(Boolean);

                                  const options = [
                                    { key: 'A', text: q.option_a },
                                    { key: 'B', text: q.option_b },
                                    { key: 'C', text: q.option_c },
                                    { key: 'D', text: q.option_d },
                                  ].filter(
                                    (opt) =>
                                      opt.text !== undefined &&
                                      opt.text !== null &&
                                      String(opt.text).trim() !== ''
                                  );

                                  return (
                                    <div
                                      key={qKey}
                                      className="live-exam-question-card"
                                    >
                                      <div className="live-exam-question-header">
                                        <span className="live-exam-qnum">
                                          Q{qIdx + 1}.
                                        </span>
                                        <div className="live-exam-qtext-lines">
                                          {lines.length > 1 ? (
                                            <>
                                              <span className="live-exam-qline-primary">
                                                {lines[0]}
                                              </span>
                                              <span className="live-exam-qline-secondary">
                                                {lines.slice(1).join(' ')}
                                              </span>
                                            </>
                                          ) : (
                                            <span className="live-exam-qline-primary">
                                              {rawText}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="live-exam-options-grid-4col">
                                        {options.map((opt) => {
                                          const isChecked =
                                            selectedVal === opt.key;
                                          return (
                                            <label
                                              key={opt.key}
                                              className={`live-exam-option-label ${isChecked ? 'selected' : ''
                                                }`}
                                            >
                                              <input
                                                type="radio"
                                                name={`question_${qKey}`}
                                                value={opt.key}
                                                checked={isChecked}
                                                onChange={() =>
                                                  handleSelectOption(
                                                    qKey,
                                                    opt.key
                                                  )
                                                }
                                              />
                                              <span className="live-exam-opt-key">
                                                {opt.key}.
                                              </span>
                                              <span className="live-exam-opt-text">
                                                {opt.text}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}

                                <div className="live-exam-submit-bottom-bar">
                                  <button
                                    type="submit"
                                    className="live-exam-submit-btn"
                                    disabled={submitting}
                                  >
                                    {submitting
                                      ? 'Submitting Answers...'
                                      : 'Submit All Answers →'}
                                  </button>
                                </div>
                              </form>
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
        </div>
      )}
    </div>
  );
}