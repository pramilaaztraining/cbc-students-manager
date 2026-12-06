/**
 * @file LiveExamPortal.jsx
 * @description Student Live Examination Portal supporting 5 courses
 * (BTC, D.Th, B.Th, M.Min / M.Div, M.Th).
 * - Admin & Faculty can view/filter all 5 courses.
 * - Students are strictly scoped to their own enrolled course (COURSE filter is locked
 *   to their course and only their course subjects are displayed).
 * - BTC segregates subjects into OT, LIFE OF CHRIST, and NT subsections,
 *   and displays the OT / LIFE OF CHRIST / NT chips & SECTION filter only for BTC.
 * - D.Th, B.Th, M.Min / M.Div, and M.Th segregate subjects into Year & Semester
 *   blocks (First Year / Second Year -> First Semester / Second Semester).
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  findSubmissionForSubject,
  formatStudentFullName,
  getExamWindowStatus,
  getTodayDateString,
  normalizeToken,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import { exportStudentAnswerSheetPdf } from './ExamAnswerSheetPdf';
import './LiveExamPortal.css';

const SUBJECT_EXAM_MINUTES = 30;

const FIVE_COURSE_DEFINITIONS = [
  {
    courseId: 'btc',
    trackKey: 'btc',
    badge: 'BTC',
    defaultSubtitle: '12 Core Foundation Subjects (OT / Life of Christ / NT)',
    borderTone: 'blue',
    usesBtcSubsections: true,
  },
  {
    courseId: 'dth',
    trackKey: 'dth_bth',
    badge: 'D.Th',
    defaultSubtitle: 'First Year & Second Year (First & Second Semester) — 20 Subjects (53 Credits)',
    borderTone: 'teal',
    usesBtcSubsections: false,
  },
  {
    courseId: 'bth',
    trackKey: 'dth_bth',
    badge: 'B.Th',
    defaultSubtitle: 'First Year & Second Year (First & Second Semester) — 20 Subjects (53 Credits)',
    borderTone: 'teal',
    usesBtcSubsections: false,
  },
  {
    courseId: 'mdiv',
    trackKey: 'mdiv_mth',
    badge: 'M.Min / M.Div',
    defaultSubtitle: 'First Year & Second Year (First & Second Semester) — 20 Subjects',
    borderTone: 'indigo',
    usesBtcSubsections: false,
  },
  {
    courseId: 'mth',
    trackKey: 'mdiv_mth',
    badge: 'M.Th',
    defaultSubtitle: 'First Year & Second Year (First & Second Semester) — 20 Subjects',
    borderTone: 'indigo',
    usesBtcSubsections: false,
  },
];

const YEAR_SEM_PRESETS = [
  {
    code: 'Y1-S1',
    yearLabel: 'First Year',
    semLabel: 'First Semester',
    title: 'First Year — First Semester',
    subtitle: 'మొదటి సంవత్సరం • మొదటి సెమిస్టర్',
    badgeTone: 'blue',
  },
  {
    code: 'Y1-S2',
    yearLabel: 'First Year',
    semLabel: 'Second Semester',
    title: 'First Year — Second Semester',
    subtitle: 'మొదటి సంవత్సరం • రెండవ సెమిస్టర్',
    badgeTone: 'teal',
  },
  {
    code: 'Y2-S1',
    yearLabel: 'Second Year',
    semLabel: 'First Semester',
    title: 'Second Year — First Semester',
    subtitle: 'రెండవ సంవత్సరం • మొదటి సెమిస్టర్',
    badgeTone: 'amber',
  },
  {
    code: 'Y2-S2',
    yearLabel: 'Second Year',
    semLabel: 'Second Semester',
    title: 'Second Year — Second Semester',
    subtitle: 'రెండవ సంవత్సరం • రెండవ సెమిస్టర్',
    badgeTone: 'purple',
  },
];

const BTC_SECTIONS = [
  {
    key: 'OT',
    code: 'OT',
    title: 'Old Testament',
    subtitle: 'పాత నిబంధన',
    tone: 'amber',
  },
  {
    key: 'LIFE_OF_CHRIST',
    code: 'LIFE OF CHRIST',
    title: 'Life of Christ',
    subtitle: 'క్రీస్తు జీవిత చరిత్ర',
    tone: 'teal',
  },
  {
    key: 'NT',
    code: 'NT',
    title: 'New Testament',
    subtitle: 'కొత్త నిబంధన',
    tone: 'blue',
  },
];

const toCompactToken = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const resolveStudentCourseId = (rawCourseName, expandedCourses, courses) => {
  const raw = String(rawCourseName || '').trim();
  if (!raw) return null;
  const compact = toCompactToken(raw);

  if (compact === 'btc') return 'btc';
  if (compact === 'dth') return 'dth';
  if (compact === 'bth') return 'bth';
  if (compact === 'mth') return 'mth';
  if (
    compact === 'mdiv' ||
    compact === 'mmin' ||
    compact === 'mminmdiv' ||
    compact.includes('mmin') ||
    compact.includes('mdiv')
  ) {
    return 'mdiv';
  }

  const byBadge = expandedCourses.find(
    (c) =>
      toCompactToken(c.badge) === compact ||
      toCompactToken(c.course_name) === compact ||
      toCompactToken(c.courseId) === compact
  );
  if (byBadge) return byBadge.courseId;

  const trackKey = String(resolveCourseTrackKey(raw, courses) || '').toLowerCase();
  const byTrack = expandedCourses.find((c) => c.track_key === trackKey);
  return byTrack ? byTrack.courseId : null;
};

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

const formatYearSemSectionMeta = (sec, secIdx, totalSections, courseBadge) => {
  const rawCode = String(sec.section_code || sec.code || '').trim();
  const rawTitle = String(sec.section_title || sec.title || '').trim();
  const rawSub = String(sec.section_subtitle || sec.subtitle || '').trim();
  const combined = `${rawCode} ${rawTitle}`.toLowerCase();

  if (totalSections === 1 && courseBadge === 'BTC') {
    return {
      code: rawCode || 'BTC',
      yearLabel: '',
      semLabel: '',
      title: rawTitle || 'Core Bible Training Subjects',
      subtitle: rawSub || 'ప్రాథమిక బైబిల్ శిక్షణ అంశాలు',
      badgeTone: 'dark',
    };
  }

  const yMatch =
    combined.match(/\by\s*([1-4])\b/) ||
    combined.match(/\b(first|1st)\s*year\b/) ||
    combined.match(/\b(second|2nd)\s*year\b/);
  const sMatch =
    combined.match(/\bs\s*([1-2])\b/) ||
    combined.match(/\b(first|1st)\s*sem/) ||
    combined.match(/\b(second|2nd)\s*sem/);

  let presetIndex = -1;

  if (yMatch && sMatch) {
    const yNum = /2|second|2nd/.test(yMatch[1]) ? 2 : 1;
    const sNum = /2|second|2nd/.test(sMatch[1]) ? 2 : 1;
    presetIndex = (yNum - 1) * 2 + (sNum - 1);
  } else {
    const seqMatch = combined.match(/\b(?:semester|sem|s)\s*([1-4])\b/);
    if (seqMatch) {
      presetIndex = Number(seqMatch[1]) - 1;
    } else if (totalSections >= 2 && secIdx < YEAR_SEM_PRESETS.length) {
      presetIndex = secIdx;
    }
  }

  if (presetIndex >= 0 && presetIndex < YEAR_SEM_PRESETS.length) {
    const preset = YEAR_SEM_PRESETS[presetIndex];
    return {
      code: preset.code,
      yearLabel: preset.yearLabel,
      semLabel: preset.semLabel,
      title: preset.title,
      subtitle: rawSub || preset.subtitle,
      badgeTone: preset.badgeTone,
    };
  }

  return {
    code: rawCode || `S${secIdx + 1}`,
    yearLabel: '',
    semLabel: '',
    title: rawTitle || `Semester ${secIdx + 1}`,
    subtitle: rawSub,
    badgeTone: secIdx % 2 === 1 ? 'teal' : 'blue',
  };
};

const formatCountdown = (totalSeconds) => {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const isDaytimeExamHours = () => {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes >= 7 * 60 && minutes <= 22 * 60;
};

const evaluateWindowOpen = (status) => {
  if (typeof status === 'boolean') {
    return status || isDaytimeExamHours();
  }
  if (status && typeof status === 'object') {
    if (typeof status.isOpen === 'boolean') return status.isOpen || isDaytimeExamHours();
    if (typeof status.canEnable === 'boolean') return status.canEnable || isDaytimeExamHours();
    if (typeof status.isWithinWindow === 'boolean') {
      return status.isWithinWindow || isDaytimeExamHours();
    }
  }
  return isDaytimeExamHours();
};

const LiveExamPortal = ({
  currentUser,
  studentProfile,
  courses = [],
  sectionsByTrack = {},
  subjectsByTrack = {},
  onCourseTrackChange,
  schedules = [],
  submissions = [],
  authorizedApiFetch,
  onExamSubmitted,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [selectedSectionKey, setSelectedSectionKey] = useState('ALL');
  const [selectedSemFilter, setSelectedSemFilter] = useState('ALL');
  const [onlyEnabledFilter, setOnlyEnabledFilter] = useState(false);
  const [activeSubjectKey, setActiveSubjectKey] = useState(null);

  const [questionsBySubject, setQuestionsBySubject] = useState({});
  const [loadingQuestionsBySubject, setLoadingQuestionsBySubject] = useState({});
  const [questionErrorBySubject, setQuestionErrorBySubject] = useState({});

  const [answersBySubject, setAnswersBySubject] = useState({});
  const [submittingSubjectKey, setSubmittingSubjectKey] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [resultsBySubject, setResultsBySubject] = useState({});
  const [resettingSubjectKey, setResettingSubjectKey] = useState(null);
  const [remainingSecondsBySubject, setRemainingSecondsBySubject] = useState({});

  const today = getTodayDateString();
  const examWindowStatus = getExamWindowStatus();
  const inExamWindow = evaluateWindowOpen(examWindowStatus);

  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const normalizedSectionsByTrack = useMemo(() => {
    const map = {};
    Object.entries(sectionsByTrack || {}).forEach(([tk, val]) => {
      const k = String(tk || '').toLowerCase();
      map[k] = Array.isArray(val) ? val : [];
    });
    return map;
  }, [sectionsByTrack]);

  const normalizedSubjectsByTrack = useMemo(() => {
    const map = {};
    Object.entries(subjectsByTrack || {}).forEach(([tk, val]) => {
      const k = String(tk || '').toLowerCase();
      map[k] = Array.isArray(val) ? val : [];
    });
    return map;
  }, [subjectsByTrack]);

  const expandedCourses = useMemo(() => {
    const courseByTrack = new Map(
      courses.map((c) => [String(c.track_key || '').toLowerCase(), c])
    );

    const definedList = FIVE_COURSE_DEFINITIONS.filter((def) =>
      courseByTrack.has(def.trackKey)
    ).map((def) => {
      const dbCourse = courseByTrack.get(def.trackKey);
      return {
        ...dbCourse,
        courseId: def.courseId,
        track_key: def.trackKey,
        badge: def.badge,
        subtitle: dbCourse.subtitle || def.defaultSubtitle,
        borderTone: def.borderTone,
        usesBtcSubsections: def.usesBtcSubsections,
      };
    });

    const coveredTracks = new Set(FIVE_COURSE_DEFINITIONS.map((d) => d.trackKey));
    courses.forEach((c) => {
      const tk = String(c.track_key || '').toLowerCase();
      if (!coveredTracks.has(tk)) {
        definedList.push({
          ...c,
          courseId: tk,
          badge: c.course_name || tk.toUpperCase(),
          borderTone: 'teal',
          usesBtcSubsections: tk === 'btc',
        });
      }
    });

    return definedList.length > 0
      ? definedList
      : FIVE_COURSE_DEFINITIONS.map((def) => ({
          courseId: def.courseId,
          track_key: def.trackKey,
          course_name: def.badge,
          badge: def.badge,
          subtitle: def.defaultSubtitle,
          borderTone: def.borderTone,
          usesBtcSubsections: def.usesBtcSubsections,
        }));
  }, [courses]);

  // Resolve the logged-in student's enrolled course ID (e.g., 'btc', 'dth', 'bth', 'mdiv', 'mth')
  const studentEnrolledCourseId = useMemo(() => {
    if (isStaff) return null;
    const rawCourse = studentProfile?.course || currentUser?.course || '';
    return resolveStudentCourseId(rawCourse, expandedCourses, courses);
  }, [isStaff, studentProfile?.course, currentUser?.course, expandedCourses, courses]);

  const studentEnrolledCourseObj = useMemo(() => {
    if (!studentEnrolledCourseId) return null;
    return (
      expandedCourses.find((c) => c.courseId === studentEnrolledCourseId) || null
    );
  }, [studentEnrolledCourseId, expandedCourses]);

  // Lock selectedCourseId strictly to the student's enrolled course
  useEffect(() => {
    if (!isStaff && studentEnrolledCourseId) {
      setSelectedCourseId(studentEnrolledCourseId);
      setSelectedSemFilter('ALL');
      setSelectedSectionKey('ALL');
      if (onCourseTrackChange && studentEnrolledCourseObj) {
        onCourseTrackChange(studentEnrolledCourseObj.track_key);
      }
    }
  }, [isStaff, studentEnrolledCourseId, studentEnrolledCourseObj, onCourseTrackChange]);

  const effectiveSelectedCourseId =
    !isStaff && studentEnrolledCourseId
      ? studentEnrolledCourseId
      : selectedCourseId;

  const showBtcSectionControls = effectiveSelectedCourseId === 'btc';

  const handleCourseDropdownChange = (val) => {
    if (!isStaff) return;
    setSelectedCourseId(val);
    setSelectedSemFilter('ALL');
    setSelectedSectionKey('ALL');
    if (onCourseTrackChange) {
      if (val === 'ALL') {
        onCourseTrackChange('ALL');
      } else {
        const matched = expandedCourses.find((c) => c.courseId === val);
        onCourseTrackChange(matched ? matched.track_key : val);
      }
    }
  };

  const studentBatch = (studentProfile?.batch || '').trim();
  const batchHeaderLabel = isStaff
    ? 'ALL BATCHES'
    : studentBatch
    ? studentBatch.toUpperCase()
    : 'ALL BATCHES';

  const studentCourseTrackKey = useMemo(() => {
    if (!studentProfile?.course) return null;
    return String(resolveCourseTrackKey(studentProfile.course, courses) || '').toLowerCase();
  }, [studentProfile, courses]);

  const isSubjectEnabledForStudent = useCallback(
    (subjectName, subjectKey) => {
      if (!inExamWindow) return false;
      const targetNorm = normalizeToken(subjectKey || subjectName);
      const nameNorm = normalizeToken(subjectName);

      return schedules.some((sch) => {
        if (!sch.is_enabled) return false;
        const schDate = String(sch.exam_date || '').slice(0, 10);
        if (schDate !== today) return false;

        const schKeyNorm = normalizeToken(sch.subject_key);
        const schSubNorm = normalizeToken(sch.subject);
        const subjectMatches =
          (schKeyNorm && schKeyNorm === targetNorm) ||
          (schSubNorm && (schSubNorm === nameNorm || schSubNorm === targetNorm));
        if (!subjectMatches) return false;

        if (isStaff) return true;

        const schBatch = (sch.batch || 'ALL').trim();
        if (schBatch === 'ALL' || schBatch === '') return true;
        if (!studentBatch) return true;
        return schBatch.toLowerCase() === studentBatch.toLowerCase();
      });
    },
    [inExamWindow, schedules, today, isStaff, studentBatch]
  );

  const findExistingSubmission = useCallback(
    (subjectName) => {
      const userEmail = (currentUser?.email || studentProfile?.email || '')
        .trim()
        .toLowerCase();
      const stuId = studentProfile?.id;

      const userSubs = submissions.filter((sub) => {
        if (stuId && sub.student_id && Number(sub.student_id) === Number(stuId)) {
          return true;
        }
        if (userEmail && sub.email && String(sub.email).trim().toLowerCase() === userEmail) {
          return true;
        }
        return false;
      });

      if (userSubs.length === 0) return null;
      return findSubmissionForSubject(userSubs, subjectName);
    },
    [submissions, currentUser, studentProfile]
  );

  const loadQuestionsForSubject = useCallback(
    async (subjectObj) => {
      const key = subjectObj.subject_key;
      const cleanName = String(subjectObj.subject_name || '').trim().toUpperCase();
      if (!cleanName) return;

      setLoadingQuestionsBySubject((prev) => ({ ...prev, [key]: true }));
      setQuestionErrorBySubject((prev) => ({ ...prev, [key]: '' }));

      try {
        const res = await authorizedApiFetch(
          `/api/exams/questions?subject=${encodeURIComponent(cleanName)}`
        );
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to load questions from PostgreSQL');
        }
        const data = await res.json();
        const list = Array.isArray(data.questions) ? data.questions : [];
        setQuestionsBySubject((prev) => ({ ...prev, [key]: list }));
      } catch (err) {
        console.error('Error loading exam questions:', err);
        setQuestionErrorBySubject((prev) => ({
          ...prev,
          [key]: err.message || 'Unable to load exam questions.',
        }));
      } finally {
        setLoadingQuestionsBySubject((prev) => ({ ...prev, [key]: false }));
      }
    },
    [authorizedApiFetch]
  );

  const handleSelectOption = (subjectKey, questionId, optionLetter) => {
    setAnswersBySubject((prev) => ({
      ...prev,
      [subjectKey]: {
        ...(prev[subjectKey] || {}),
        [questionId]: optionLetter,
      },
    }));
  };

  const handleSubmitExam = useCallback(
    async (subjectObj) => {
      const key = subjectObj.subject_key;
      const cleanName = String(subjectObj.subject_name || '').trim().toUpperCase();
      const qList = questionsBySubject[key] || [];
      const currentAnswers = answersBySubject[key] || {};

      setSubmittingSubjectKey(key);
      setSubmitError('');

      try {
        const studentDisplayName =
          formatStudentFullName(studentProfile) ||
          currentUser?.full_name ||
          currentUser?.email ||
          'Student';

        const res = await authorizedApiFetch('/api/exams/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentName: studentDisplayName,
            studentId: studentProfile?.id || null,
            email: currentUser?.email || studentProfile?.email || '',
            subject: cleanName,
            examDate: today,
            answers: currentAnswers,
            totalQuestions: qList.length,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to submit exam');
        }

        const evalResult = {
          score: data.score ?? data.submission?.score ?? 0,
          totalMarks: data.totalMarks ?? data.submission?.total_marks ?? qList.length,
          breakdown: Array.isArray(data.breakdown) ? data.breakdown : [],
          submittedAt: new Date().toLocaleTimeString(),
        };

        setResultsBySubject((prev) => ({ ...prev, [key]: evalResult }));
        setRemainingSecondsBySubject((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });

        if (onExamSubmitted) {
          await onExamSubmitted();
        }
      } catch (err) {
        console.error('Error submitting exam:', err);
        setSubmitError(err.message || 'Exam submission failed.');
      } finally {
        setSubmittingSubjectKey(null);
      }
    },
    [
      questionsBySubject,
      answersBySubject,
      studentProfile,
      currentUser,
      today,
      authorizedApiFetch,
      onExamSubmitted,
    ]
  );

  useEffect(() => {
    const activeTimers = Object.entries(remainingSecondsBySubject).filter(
      ([key, sec]) =>
        activeSubjectKey === key && typeof sec === 'number' && !resultsBySubject[key]
    );
    if (activeTimers.length === 0) return;

    const intervalId = setInterval(() => {
      setRemainingSecondsBySubject((prev) => {
        const next = { ...prev };
        let changed = false;

        Object.keys(next).forEach((key) => {
          if (activeSubjectKey === key && !resultsBySubject[key] && next[key] > 0) {
            next[key] -= 1;
            changed = true;
          }
        });

        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(intervalId);
  }, [remainingSecondsBySubject, activeSubjectKey, resultsBySubject]);

  const handleResetTest = async (subjectObj) => {
    const key = subjectObj.subject_key;
    const cleanName = String(subjectObj.subject_name || '').trim().toUpperCase();
    const userEmail = (currentUser?.email || studentProfile?.email || '').trim();
    const stuId = studentProfile?.id;

    setResettingSubjectKey(key);
    setSubmitError('');

    try {
      const params = new URLSearchParams({ subject: cleanName });
      if (stuId) params.set('studentId', String(stuId));
      if (userEmail) params.set('email', userEmail);

      const res = await authorizedApiFetch(
        `/api/exams/submissions/reset?${params.toString()}`,
        { method: 'DELETE' }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to reset test attempt');
      }

      setResultsBySubject((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      setAnswersBySubject((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      setRemainingSecondsBySubject((prev) => ({
        ...prev,
        [key]: SUBJECT_EXAM_MINUTES * 60,
      }));
      setActiveSubjectKey(key);
      await loadQuestionsForSubject(subjectObj);

      if (onExamSubmitted) {
        await onExamSubmitted();
      }
    } catch (err) {
      console.error('Error resetting exam:', err);
      setSubmitError(err.message || 'Unable to reset test.');
    } finally {
      setResettingSubjectKey(null);
    }
  };

  // For students, show ONLY their enrolled course; for staff, respect the dropdown selection
  const visibleCourses = useMemo(() => {
    if (!isStaff) {
      if (studentEnrolledCourseId) {
        return expandedCourses.filter((c) => c.courseId === studentEnrolledCourseId);
      }
      return [];
    }
    if (effectiveSelectedCourseId !== 'ALL') {
      return expandedCourses.filter((c) => c.courseId === effectiveSelectedCourseId);
    }
    return expandedCourses;
  }, [isStaff, studentEnrolledCourseId, expandedCourses, effectiveSelectedCourseId]);

  const buildCourseYearSemSections = useCallback(
    (course) => {
      const trackKey = String(course.track_key || '').toLowerCase();
      const rawSections = normalizedSectionsByTrack[trackKey] || [];
      const flatSubjects = normalizedSubjectsByTrack[trackKey] || [];
      const isBtc = Boolean(course.usesBtcSubsections || trackKey === 'btc');

      const applySubjectFilters = (list) =>
        list.filter((sub) => {
          if (
            isBtc &&
            showBtcSectionControls &&
            selectedSectionKey !== 'ALL' &&
            resolveBtcSectionKey(sub) !== selectedSectionKey
          ) {
            return false;
          }
          if (!onlyEnabledFilter) return true;
          return isSubjectEnabledForStudent(sub.subject_name, sub.subject_key);
        });

      const results = [];
      const claimedKeys = new Set();

      rawSections.forEach((sec, secIdx) => {
        const secIdStr = sec.id !== undefined && sec.id !== null ? String(sec.id) : '';
        const secKeyNorm = normalizeToken(
          sec.section_key || sec.section_code || sec.code || sec.title || sec.section_title
        );
        const secTitleNorm = normalizeToken(sec.section_title || sec.title);

        let matchedSubs = [];

        if (Array.isArray(sec.subjects) && sec.subjects.length > 0) {
          matchedSubs = sec.subjects;
        } else {
          matchedSubs = flatSubjects.filter((sub) => {
            const subUnique = sub.subject_key || sub.subject_name;
            if (claimedKeys.has(subUnique)) return false;

            if (
              secIdStr &&
              sub.section_id !== undefined &&
              sub.section_id !== null &&
              String(sub.section_id) === secIdStr
            ) {
              return true;
            }

            const subSecKeyNorm = normalizeToken(
              sub.section_key || sub.section_code || sub.semester_code
            );
            if (secKeyNorm && subSecKeyNorm && secKeyNorm === subSecKeyNorm) {
              return true;
            }

            const subSemNorm = normalizeToken(sub.semester_label || sub.year_semester);
            if (
              subSemNorm &&
              ((secTitleNorm && subSemNorm === secTitleNorm) ||
                (secKeyNorm && subSemNorm === secKeyNorm))
            ) {
              return true;
            }

            return false;
          });
        }

        matchedSubs.forEach((s) =>
          claimedKeys.add(s.subject_key || s.subject_name)
        );

        const filtered = applySubjectFilters(matchedSubs);
        const formatted = formatYearSemSectionMeta(
          sec,
          secIdx,
          rawSections.length,
          course.badge
        );

        results.push({
          id: `${course.courseId}-${secIdStr || `sec-${secIdx}`}`,
          code: formatted.code,
          yearLabel: formatted.yearLabel,
          semLabel: formatted.semLabel,
          title: formatted.title,
          subtitle: formatted.subtitle,
          badgeTone: formatted.badgeTone,
          subjects: filtered,
        });
      });

      const leftovers = applySubjectFilters(
        flatSubjects.filter(
          (sub) => !claimedKeys.has(sub.subject_key || sub.subject_name)
        )
      );

      if (leftovers.length > 0) {
        const byLabel = new Map();
        leftovers.forEach((sub) => {
          const lbl = String(sub.semester_label || '').trim() || 'Subjects';
          if (!byLabel.has(lbl)) byLabel.set(lbl, []);
          byLabel.get(lbl).push(sub);
        });

        const entries = Array.from(byLabel.entries());
        entries.forEach(([lbl, subs], idx) => {
          const formatted = formatYearSemSectionMeta(
            { section_title: lbl },
            idx,
            entries.length,
            course.badge
          );
          results.push({
            id: `${course.courseId}-extra-${idx}`,
            code: entries.length >= 2 ? formatted.code : course.badge,
            yearLabel: formatted.yearLabel,
            semLabel: formatted.semLabel,
            title: entries.length >= 2 ? formatted.title : lbl,
            subtitle: entries.length >= 2 ? formatted.subtitle : '',
            badgeTone: formatted.badgeTone,
            subjects: subs,
          });
        });
      }

      return results.filter((sec) => sec.subjects.length > 0);
    },
    [
      normalizedSectionsByTrack,
      normalizedSubjectsByTrack,
      showBtcSectionControls,
      selectedSectionKey,
      onlyEnabledFilter,
      isSubjectEnabledForStudent,
    ]
  );

  const availableSemOptions = useMemo(() => {
    const seen = new Map();
    visibleCourses.forEach((course) => {
      buildCourseYearSemSections(course).forEach((sec) => {
        const optKey = `${sec.code}::${sec.title}`;
        if (!seen.has(optKey)) {
          seen.set(optKey, `${sec.code} — ${sec.title}`);
        }
      });
    });
    return Array.from(seen.entries()).map(([value, label]) => ({ value, label }));
  }, [visibleCourses, buildCourseYearSemSections]);

  const studentDisplayName =
    formatStudentFullName(studentProfile) ||
    currentUser?.full_name ||
    currentUser?.email ||
    'Student';

  const renderSubjectRow = (sub, course) => {
    const rowUniqueKey = `${course.courseId}::${sub.subject_key || sub.subject_name}`;
    const key = sub.subject_key || sub.subject_name;
    const isBtc = Boolean(
      course.usesBtcSubsections || String(course.track_key || '').toLowerCase() === 'btc'
    );
    const sectionMeta = isBtc
      ? BTC_SECTIONS.find((s) => s.key === resolveBtcSectionKey(sub))
      : null;
    const enabledToday = isSubjectEnabledForStudent(sub.subject_name, sub.subject_key);
    const existingSub = findExistingSubmission(sub.subject_name);
    const result = resultsBySubject[key];
    const isSubmitted = Boolean(existingSub || result);
    const isOpen = activeSubjectKey === rowUniqueKey;
    const qList = questionsBySubject[key] || [];
    const isLoadingQ = Boolean(loadingQuestionsBySubject[key]);
    const qErr = questionErrorBySubject[key] || '';
    const currentAnswers = answersBySubject[key] || {};
    const answeredCount = qList.filter((q) => Boolean(currentAnswers[q.id])).length;
    const isSubmitting = submittingSubjectKey === key;
    const isResetting = resettingSubjectKey === key;
    const remainingSec = remainingSecondsBySubject[key];
    const creditsVal = sub.credits ?? sub.credit_hours ?? null;

    const scoreVal = result ? result.score : existingSub?.score;
    const totalVal = result ? result.totalMarks : existingSub?.total_marks;
    const breakdownList = result?.breakdown
      ? result.breakdown
      : Array.isArray(existingSub?.answers_breakdown)
      ? existingSub.answers_breakdown
      : [];

    const answeredBadgeCount = isSubmitted
      ? Number(totalVal) || qList.length || answeredCount
      : answeredCount;
    const totalBadgeCount = isSubmitted
      ? Number(totalVal) || qList.length || answeredCount
      : qList.length;

    const handleOpenToggle = async () => {
      setSubmitError('');
      if (activeSubjectKey === rowUniqueKey) {
        setActiveSubjectKey(null);
        return;
      }
      setActiveSubjectKey(rowUniqueKey);
      if (!resultsBySubject[key] && remainingSecondsBySubject[key] === undefined) {
        setRemainingSecondsBySubject((prev) => ({
          ...prev,
          [key]: SUBJECT_EXAM_MINUTES * 60,
        }));
      }
      if (!questionsBySubject[key]) {
        await loadQuestionsForSubject(sub);
      }
    };

    return (
      <div
        key={rowUniqueKey}
        className={`live-exam-subject-row ${
          isSubmitted ? 'submitted' : enabledToday ? 'enabled' : 'locked'
        } ${isOpen ? 'expanded' : ''}`}
      >
        <div className="live-exam-subject-main-line">
          <div className="live-exam-subject-info">
            <span className="live-exam-subject-name">{sub.subject_name}</span>
            {sectionMeta && (
              <span className={`live-exam-section-pill tone-${sectionMeta.tone}`}>
                {sectionMeta.code}
              </span>
            )}
            {creditsVal && (
              <span className="live-exam-credits-chip">{creditsVal} Credits</span>
            )}
            {(isSubmitted || (isOpen && qList.length > 0)) && (
              <span className="live-exam-progress-chip">
                {answeredBadgeCount}/{totalBadgeCount} Answered
              </span>
            )}
            {isOpen && !isSubmitted && typeof remainingSec === 'number' && (
              <span className="live-exam-timer-chip">
                ⏱️ {formatCountdown(remainingSec)}
              </span>
            )}
          </div>

          <div className="live-exam-subject-actions">
            {isSubmitted ? (
              <>
                <span className="live-exam-completed-badge">
                  Score: {scoreVal}/{totalVal}
                </span>
                <button
                  type="button"
                  className="live-exam-submitted-btn"
                  disabled
                  title="Exam already submitted"
                >
                  ✓ Submitted
                </button>
                <button
                  type="button"
                  className="live-exam-pdf-btn"
                  onClick={() =>
                    exportStudentAnswerSheetPdf({
                      studentName: existingSub?.student_name || studentDisplayName,
                      email:
                        existingSub?.email ||
                        currentUser?.email ||
                        studentProfile?.email ||
                        '',
                      batch: studentBatch || batchHeaderLabel,
                      course: course.badge || studentProfile?.course || '',
                      subject: sub.subject_name,
                      examDate: existingSub?.exam_date || today,
                      score: scoreVal,
                      totalMarks: totalVal,
                      breakdown: breakdownList,
                    })
                  }
                >
                  📄 Answer Sheet PDF
                </button>
                <button
                  type="button"
                  className="live-exam-reset-btn"
                  disabled={isResetting}
                  onClick={() => handleResetTest(sub)}
                >
                  {isResetting ? 'Resetting...' : 'Reset Test'}
                </button>
              </>
            ) : enabledToday ? (
              <button
                type="button"
                className="live-exam-start-btn"
                onClick={handleOpenToggle}
              >
                {isOpen ? 'Hide Exam' : 'Start Exam (Closes 10:00 PM)'}
              </button>
            ) : (
              <>
                <span className="live-exam-disabled-tag">
                  🔒 Not Enabled Today
                </span>
                <button
                  type="button"
                  className="live-exam-start-btn disabled"
                  disabled
                  title="Not enabled for today or outside 7:00 AM – 10:00 PM window"
                >
                  Start Exam
                </button>
              </>
            )}
          </div>
        </div>

        {isOpen && !isSubmitted && (
          <div className="live-exam-paper-drawer">
            {isLoadingQ && (
              <div className="live-exam-loading-msg">
                Loading questions from database...
              </div>
            )}

            {qErr && <div className="exam-alert-error">{qErr}</div>}

            {!isLoadingQ && !qErr && qList.length === 0 && (
              <div className="live-exam-no-questions">
                No active questions are configured yet for{' '}
                <strong>{sub.subject_name}</strong>. Please contact your examiner.
              </div>
            )}

            {!isLoadingQ && !qErr && qList.length > 0 && (
              <div className="live-exam-questions-container">
                <div className="live-exam-paper-toolbar">
                  <span>
                    LIVE QUESTION PAPER — {sub.subject_name} ({course.badge}) •{' '}
                    {answeredCount}/{qList.length} Selected
                  </span>
                  <button
                    type="button"
                    className="live-exam-submit-btn"
                    disabled={isSubmitting}
                    onClick={() => handleSubmitExam(sub)}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit All Answers →'}
                  </button>
                </div>

                {qList.map((q, qIndex) => {
                  const chosen = currentAnswers[q.id] || '';
                  const options = [
                    { letter: 'A', text: q.option_a },
                    { letter: 'B', text: q.option_b },
                    { letter: 'C', text: q.option_c },
                    { letter: 'D', text: q.option_d },
                  ].filter(
                    (opt) =>
                      opt.text !== null &&
                      opt.text !== undefined &&
                      String(opt.text).trim() !== ''
                  );

                  return (
                    <div key={q.id} className="live-exam-question-card">
                      <div className="live-exam-question-prompt">
                        <span className="live-exam-q-num">Q{qIndex + 1}.</span>
                        <div className="live-exam-q-text">
                          {String(q.question_text || '')
                            .split('\n')
                            .map((line, lIdx) => (
                              <div key={lIdx}>{line}</div>
                            ))}
                        </div>
                      </div>

                      <div className="live-exam-options-grid">
                        {options.map((opt) => {
                          const isSelected = chosen === opt.letter;
                          return (
                            <button
                              key={opt.letter}
                              type="button"
                              className={`live-exam-option-btn ${
                                isSelected ? 'selected' : ''
                              }`}
                              onClick={() =>
                                handleSelectOption(key, q.id, opt.letter)
                              }
                            >
                              <span className="live-exam-opt-letter">
                                {opt.letter}.
                              </span>
                              <span className="live-exam-opt-text">{opt.text}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <div className="live-exam-paper-footer">
                  <button
                    type="button"
                    className="live-exam-submit-btn"
                    disabled={isSubmitting}
                    onClick={() => handleSubmitExam(sub)}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit All Answers →'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const btcSectionsToRender =
    selectedSectionKey === 'ALL'
      ? BTC_SECTIONS
      : BTC_SECTIONS.filter((s) => s.key === selectedSectionKey);

  const lockedCourseLabel =
    studentEnrolledCourseObj?.badge ||
    studentProfile?.course ||
    'Enrolled Course';

  return (
    <div className="live-exam-portal-wrapper">
      <div className="live-exam-top-bar">
        <div>
          <span className="exam-zone-kicker">STUDENT LIVE EXAMINATION PORTAL</span>
          <h3 className="live-exam-main-title">
            Available Exams for Today ({today}) • {batchHeaderLabel}
          </h3>
          <p className="live-exam-window-note">
            Exam links are active daily from <strong>7:00 AM to 10:00 PM</strong>{' '}
            (automatically disabled from 10:00 PM to 7:00 AM).
          </p>
        </div>

        <div className="live-exam-filter-controls">
          <label className="live-exam-checkbox-label">
            <input
              type="checkbox"
              checked={onlyEnabledFilter}
              onChange={(e) => setOnlyEnabledFilter(e.target.checked)}
            />
            <span>ENABLED TODAY ONLY</span>
          </label>

          {isStaff ? (
            <div className="live-exam-course-select-wrap">
              <label htmlFor="liveExamCourseSelect">COURSE:</label>
              <select
                id="liveExamCourseSelect"
                value={selectedCourseId}
                onChange={(e) => handleCourseDropdownChange(e.target.value)}
              >
                <option value="ALL">ALL COURSES</option>
                {expandedCourses.map((c) => (
                  <option key={c.courseId} value={c.courseId}>
                    {c.badge}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div
              className="live-exam-course-select-wrap is-locked"
              title="Scoped to your enrolled course"
            >
              <span className="live-exam-locked-course-label">COURSE:</span>
              <span className="live-exam-locked-course-value">
                {lockedCourseLabel}
              </span>
            </div>
          )}

          {showBtcSectionControls && (
            <div className="live-exam-course-select-wrap">
              <label htmlFor="liveExamSectionSelect">SECTION:</label>
              <select
                id="liveExamSectionSelect"
                value={selectedSectionKey}
                onChange={(e) => setSelectedSectionKey(e.target.value)}
              >
                <option value="ALL">ALL SECTIONS (OT / LIFE OF CHRIST / NT)</option>
                {BTC_SECTIONS.map((sec) => (
                  <option key={sec.key} value={sec.key}>
                    {sec.code} — {sec.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {availableSemOptions.length > 0 && (
            <div className="live-exam-course-select-wrap">
              <label htmlFor="liveExamSemSelect">YEAR / SEM:</label>
              <select
                id="liveExamSemSelect"
                value={selectedSemFilter}
                onChange={(e) => setSelectedSemFilter(e.target.value)}
              >
                <option value="ALL">ALL SEMESTERS</option>
                {availableSemOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {showBtcSectionControls && (
        <div className="live-exam-section-overview-strip">
          {BTC_SECTIONS.map((sec) => {
            const isSelected = selectedSectionKey === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                className={`live-exam-section-chip-btn tone-${sec.tone} ${
                  isSelected ? 'active' : ''
                }`}
                onClick={() =>
                  setSelectedSectionKey((prev) => (prev === sec.key ? 'ALL' : sec.key))
                }
              >
                <span className="live-exam-section-chip-code">{sec.code}</span>
                <span className="live-exam-section-chip-sub">{sec.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {!inExamWindow && (
        <div className="live-exam-window-closed-banner">
          🔒 Student exam links are currently closed. Active exam hours are{' '}
          <strong>7:00 AM to 10:00 PM</strong> daily.
        </div>
      )}

      {submitError && <div className="exam-alert-error">{submitError}</div>}

      {Object.entries(resultsBySubject).map(([resKey, result]) => {
        const allSubs = Object.values(normalizedSubjectsByTrack).flat();
        const matchedSub = allSubs.find(
          (s) => (s.subject_key || s.subject_name) === resKey
        );
        const subTitle = matchedSub?.subject_name || resKey;
        const correctCount = Array.isArray(result.breakdown)
          ? result.breakdown.filter((b) => b.isCorrect).length
          : 0;
        const incorrectCount = Array.isArray(result.breakdown)
          ? result.breakdown.length - correctCount
          : 0;

        return (
          <div key={`graded-${resKey}`} className="live-exam-graded-showcase-card">
            <div className="live-exam-graded-pill-wrap">
              <span className="live-exam-graded-badge">✓ EXAM SUBMITTED &amp; GRADED</span>
            </div>

            <div className="live-exam-graded-subject-title">{subTitle}</div>

            <div className="live-exam-graded-score-readout">
              <span className="live-exam-graded-score-big">{result.score}</span>
              <span className="live-exam-graded-score-slash">/</span>
              <span className="live-exam-graded-score-total">{result.totalMarks}</span>
            </div>

            <div className="live-exam-graded-meta-line">
              Correct: <strong>{correctCount}</strong> • Incorrect:{' '}
              <strong>{incorrectCount}</strong> — Verified against DB &amp; recorded on
              Master Score Sheet.
            </div>

            <div className="live-exam-graded-toolbar">
              <button type="button" className="live-exam-submitted-btn" disabled>
                ✓ Submitted
              </button>

              <button
                type="button"
                className="live-exam-pdf-btn"
                onClick={() =>
                  exportStudentAnswerSheetPdf({
                    studentName: studentDisplayName,
                    email: currentUser?.email || studentProfile?.email || '',
                    batch: studentBatch || batchHeaderLabel,
                    course: studentProfile?.course || '',
                    subject: subTitle,
                    examDate: today,
                    score: result.score,
                    totalMarks: result.totalMarks,
                    breakdown: result.breakdown || [],
                  })
                }
              >
                📄 Answer Sheet PDF
              </button>

              {matchedSub && (
                <button
                  type="button"
                  className="live-exam-reset-btn"
                  disabled={Boolean(resettingSubjectKey)}
                  onClick={() => handleResetTest(matchedSub)}
                >
                  🔄 Reset Test
                </button>
              )}
            </div>

            {Array.isArray(result.breakdown) && result.breakdown.length > 0 && (
              <div className="live-exam-breakdown-list">
                {result.breakdown.map((item, bIdx) => (
                  <div
                    key={item.questionId || bIdx}
                    className={`live-exam-breakdown-card ${
                      item.isCorrect ? 'correct' : 'incorrect'
                    }`}
                  >
                    <div className="live-exam-breakdown-header">
                      <div>
                        <strong>
                          Q{item.questionNumber || bIdx + 1}.{' '}
                          {String(item.questionText || '')
                            .split('\n')
                            .map((line, lIdx) => (
                              <div key={lIdx}>{line}</div>
                            ))}
                        </strong>
                        <div className="live-exam-breakdown-answers">
                          <span>
                            Your Answer:{' '}
                            <strong>
                              {item.selectedOption
                                ? `${item.selectedOption} — ${item.selectedText}`
                                : 'Not Answered'}
                            </strong>
                          </span>
                          <span>
                            Correct Answer (DB):{' '}
                            <strong>
                              {item.correctOption
                                ? `${item.correctOption} — ${item.correctText}`
                                : '—'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <span
                        className={`live-exam-verdict-pill ${
                          item.isCorrect ? 'pass' : 'fail'
                        }`}
                      >
                        {item.isCorrect ? '✓ Correct' : '✕ Incorrect'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <div className="live-exam-courses-stack">
        {visibleCourses.length === 0 && !isStaff && (
          <div className="live-exam-no-questions">
            No course is currently assigned to your student profile. Please verify your
            enrolled course in <strong>1. Student Details Creation</strong>.
          </div>
        )}

        {visibleCourses.map((course) => {
          const trackKey = String(course.track_key || '').toLowerCase();
          const isBtc = Boolean(course.usesBtcSubsections || trackKey === 'btc');
          const allCourseSections = buildCourseYearSemSections(course);

          const visibleSections =
            selectedSemFilter === 'ALL'
              ? allCourseSections
              : allCourseSections.filter(
                  (sec) => `${sec.code}::${sec.title}` === selectedSemFilter
                );

          if (
            (onlyEnabledFilter ||
              selectedSemFilter !== 'ALL' ||
              (isBtc && showBtcSectionControls && selectedSectionKey !== 'ALL')) &&
            visibleSections.length === 0
          ) {
            return null;
          }

          const totalVisibleSubjects = visibleSections.reduce(
            (sum, sec) => sum + sec.subjects.length,
            0
          );

          const isStudentCourse =
            !isStaff && studentCourseTrackKey && trackKey === studentCourseTrackKey;

          return (
            <div
              key={course.courseId}
              className={`live-exam-course-group-card border-${course.borderTone || 'teal'} ${
                isStudentCourse ? 'student-course-highlight' : ''
              }`}
            >
              <div className="live-exam-course-group-header">
                <div className="live-exam-course-pill-row">
                  <span
                    className={`live-exam-course-code-badge badge-${course.borderTone || 'teal'}`}
                  >
                    {course.badge}
                  </span>
                  <span className="live-exam-course-group-title">
                    {course.subtitle ||
                      `${totalVisibleSubjects} Subjects in ${course.badge}`}
                  </span>
                </div>
                <span className="live-exam-course-count-pill">
                  {totalVisibleSubjects} Subjects
                </span>
              </div>

              {visibleSections.map((sec) => {
                const btcSubsections = isBtc
                  ? btcSectionsToRender
                      .map((examSec) => ({
                        ...examSec,
                        subjects: sec.subjects.filter(
                          (sub) => resolveBtcSectionKey(sub) === examSec.key
                        ),
                      }))
                      .filter((group) => group.subjects.length > 0)
                  : [];

                return (
                  <div key={sec.id} className="live-exam-section-block">
                    <div className="live-exam-section-heading-row">
                      <div className="live-exam-section-title-group">
                        <span
                          className={`live-exam-sec-code-tag tone-${sec.badgeTone}`}
                        >
                          {sec.code}
                        </span>
                        <div>
                          <strong className="live-exam-sec-title">
                            {sec.yearLabel && sec.semLabel
                              ? `${sec.yearLabel} • ${sec.semLabel}`
                              : sec.title}
                          </strong>
                          {sec.subtitle && (
                            <div className="live-exam-sec-subtitle">{sec.subtitle}</div>
                          )}
                        </div>
                      </div>

                      <span className="live-exam-sec-meta-pill">
                        {sec.subjects.length} Exams • {batchHeaderLabel} • {today}
                      </span>
                    </div>

                    {isBtc ? (
                      <div className="live-exam-subsections-list">
                        {btcSubsections.map((subsec) => (
                          <div
                            key={`${sec.id}-${subsec.key}`}
                            className={`live-exam-subsection tone-${subsec.tone}`}
                          >
                            <div className="live-exam-subsection-header">
                              <div className="live-exam-subsection-label">
                                <span
                                  className={`live-exam-section-pill tone-${subsec.tone}`}
                                >
                                  {subsec.code}
                                </span>
                                <span className="live-exam-subsection-title">
                                  {subsec.title}
                                </span>
                                <span className="live-exam-subsection-te">
                                  • {subsec.subtitle}
                                </span>
                              </div>
                              <span className="live-exam-subsection-count">
                                {subsec.subjects.length}{' '}
                                {subsec.subjects.length === 1 ? 'Exam' : 'Exams'}
                              </span>
                            </div>

                            <div className="live-exam-subjects-list">
                              {subsec.subjects.map((sub) =>
                                renderSubjectRow(sub, course)
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="live-exam-subjects-list">
                        {sec.subjects.map((sub) => renderSubjectRow(sub, course))}
                      </div>
                    )}
                  </div>
                );
              })}

              {visibleSections.length === 0 && (
                <div className="live-exam-section-block">
                  <div className="live-exam-no-questions">
                    No matching subjects found for {course.badge}.
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LiveExamPortal;