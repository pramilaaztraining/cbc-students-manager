/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/ExaminationHelpers.js
 * @description Shared curriculum normalizers, canonical Year & Semester
 *              groupers, subject/schedule/submission matchers, 7:00 AM –
 *              6:00 AM IST exam availability & scheduling validation checks
 *              (locked 6:00 AM – 6:59 AM IST), completion checks, DB-driven
 *              batch helpers, and score/date utilities.
 * ============================================================================
 */

export const EXAM_WINDOW_START_HOUR = 7; // 7:00 AM IST (07:00)
export const EXAM_WINDOW_END_HOUR = 6;   // 6:00 AM IST next day (06:00)
export const COLLEGE_TIMEZONE = 'Asia/Kolkata';

// Normalizes course labels into canonical comparison keys
export const normalizeCourseKey = (val) => {
  const compact = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!compact) return '';
  if (
    compact === 'M.MIN' ||
    compact === 'M.DIV' ||
    compact === 'M.MIN/M.DIV' ||
    compact === 'MMIN' ||
    compact === 'MDIV' ||
    compact === 'MMINMDIV'
  ) {
    return 'M.MIN/M.DIV';
  }
  if (compact === 'MTH' || compact === 'M.TH') {
    return 'M.TH';
  }
  return compact;
};

// Checks whether a course or track identifier represents BTC
export const isBtcCourse = (courseOrTrack) => {
  const compact = String(courseOrTrack || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return compact === 'BTC' || compact.includes('BIBLETRAINING');
};

// Identifies blank or placeholder batch values that are not real DB batches
export const isUnassignedBatchValue = (batchLabel) => {
  const value = String(batchLabel ?? '')
    .trim()
    .toLowerCase();
  return (
    !value ||
    value === '—' ||
    value === '-' ||
    value === 'to be assigned' ||
    value === 'unassigned'
  );
};

// Batch visibility and closed state are now controlled in PostgreSQL `public.batches`.
// Retained as a no-op helper for backward compatibility across callers.
export const isClosedHistoricalBatch = () => false;

// Appends batch info only for non-empty BTC batches
export const formatCourseWithOptionalBatch = (course, batch) => {
  const cleanCourse = String(course || '').trim();
  const cleanBatch = String(batch || '').trim();
  if (
    isBtcCourse(cleanCourse) &&
    !isUnassignedBatchValue(cleanBatch) &&
    cleanBatch.toUpperCase() !== 'ALL' &&
    cleanBatch.toUpperCase() !== 'ALL BATCHES'
  ) {
    return `${cleanCourse} • ${cleanBatch}`;
  }
  return cleanCourse || '—';
};

// Extracts current date and 24h time parts in IST (Asia/Kolkata)
export const getIstDateTimeParts = (now = new Date()) => {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: COLLEGE_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const parts = formatter.formatToParts(now);
    const getPart = (type) => parts.find((p) => p.type === type)?.value || '';

    const year = getPart('year');
    const month = getPart('month');
    const day = getPart('day');
    let hour = Number(getPart('hour'));
    if (hour === 24) hour = 0;
    const minute = Number(getPart('minute'));

    return {
      isoDate: `${year}-${month}-${day}`,
      hour,
      minute,
    };
  } catch {
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return {
      isoDate: `${yyyy}-${mm}-${dd}`,
      hour: now.getHours(),
      minute: now.getMinutes(),
    };
  }
};

// Formats live IST clock string for display badges
export const formatCurrentIstTime = (now = new Date()) => {
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: COLLEGE_TIMEZONE,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(now);
    return `${formatted} IST`;
  } catch {
    return now.toLocaleTimeString();
  }
};

// Returns today's YYYY-MM-DD date string in IST
export const getTodayDateString = () => {
  return getIstDateTimeParts(new Date()).isoDate;
};

// Normalizes schedule dates into YYYY-MM-DD in IST
export const normalizeScheduleDateIso = (scheduledDate, fallbackIso) => {
  if (!scheduledDate) return fallbackIso;

  if (scheduledDate instanceof Date && !Number.isNaN(scheduledDate.getTime())) {
    return getIstDateTimeParts(scheduledDate).isoDate;
  }

  const raw = String(scheduledDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return getIstDateTimeParts(parsed).isoDate;
  }

  return fallbackIso;
};

// Shifts a YYYY-MM-DD date string by whole UTC calendar days
const shiftIsoDateDays = (isoDateStr, deltaDays) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDateStr || '').trim());
  if (!match) return isoDateStr;
  const utcDate = new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]) + deltaDays
    )
  );
  if (Number.isNaN(utcDate.getTime())) return isoDateStr;
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Compares two schedule date values on normalized YYYY-MM-DD keys
export const matchesScheduleDate = (rowDate, targetDate) => {
  if (!targetDate) return true;
  const normTarget = normalizeScheduleDateIso(targetDate, targetDate);
  const normRow = normalizeScheduleDateIso(rowDate, '');
  return Boolean(normRow && normRow === normTarget);
};

// True between 07:00 AM and 05:59 AM IST; false during the 06:00–06:59 AM lock window
export const isWithinActiveIstHours = (hour, minute) => {
  const totalMinutes = hour * 60 + minute;
  const startTotalMinutes = EXAM_WINDOW_START_HOUR * 60; // 420 (07:00)
  const lockEndTotalMinutes = EXAM_WINDOW_END_HOUR * 60;  // 360 (06:00)
  return totalMinutes >= startTotalMinutes || totalMinutes < lockEndTotalMinutes;
};

// Resolves the anchor date for the overnight 7:00 AM – 6:00 AM IST window
export const getEffectiveExamAnchorDate = (now = new Date()) => {
  const { isoDate: todayIso, hour } = getIstDateTimeParts(now);
  if (hour < EXAM_WINDOW_END_HOUR) {
    return shiftIsoDateDays(todayIso, -1);
  }
  return todayIso;
};

// Validates whether an examiner can enable an exam for a given scheduled date
export const validateCanEnableExam = (scheduledDate, now = new Date()) => {
  const { isoDate: todayIso, hour, minute } = getIstDateTimeParts(now);
  const dateStr = normalizeScheduleDateIso(scheduledDate, todayIso);
  const effectiveWindowDate = getEffectiveExamAnchorDate(now);

  if (dateStr < effectiveWindowDate) {
    return {
      allowed: false,
      reason: 'PAST_DATE',
      message: `Cannot enable exam for ${dateStr}. The scheduled date has already passed.`,
    };
  }

  if (dateStr > todayIso) {
    return {
      allowed: true,
      reason: 'FUTURE_DATE',
      message: '',
    };
  }

  if (!isWithinActiveIstHours(hour, minute)) {
    return {
      allowed: false,
      reason: 'WINDOW_LOCKED_6AM_7AM',
      message:
        'Enabling exams is locked between 6:00 AM and 7:00 AM IST. Active student exam hours are 7:00 AM – 6:00 AM IST.',
    };
  }

  return {
    allowed: true,
    reason: 'OPEN',
    message: '',
  };
};

// Computes student exam availability badge and button state
export const getExamWindowStatus = (scheduledDate, isEnabled, now = new Date()) => {
  if (!isEnabled) {
    return {
      isOpen: false,
      reason: 'DISABLED',
      badgeText: '🔒 Not Enabled Today',
      buttonText: 'Link Disabled',
    };
  }

  const { isoDate: todayIso, hour, minute } = getIstDateTimeParts(now);
  const dateStr = normalizeScheduleDateIso(scheduledDate, todayIso);
  const effectiveWindowDate = getEffectiveExamAnchorDate(now);

  if (dateStr < effectiveWindowDate) {
    return {
      isOpen: false,
      reason: 'PAST_DATE',
      badgeText: '🔒 Disabled (Past Date)',
      buttonText: 'Link Disabled',
    };
  }

  if (dateStr > todayIso) {
    return {
      isOpen: false,
      reason: 'FUTURE_DATE',
      badgeText: `🕒 Scheduled (${dateStr} • 7:00 AM – 6:00 AM IST)`,
      buttonText: 'Opens 7:00 AM IST',
    };
  }

  if (!isWithinActiveIstHours(hour, minute)) {
    return {
      isOpen: false,
      reason: 'WINDOW_LOCKED_6AM_7AM',
      badgeText: '🔒 Locked (6:00 AM – 7:00 AM IST)',
      buttonText: 'Locked (6:00 AM – 7:00 AM IST)',
    };
  }

  return {
    isOpen: true,
    reason: 'OPEN',
    badgeText: '✓ Enabled Today (Active 7:00 AM – 6:00 AM IST)',
    buttonText: 'Start Exam',
  };
};

// Checks whether all questions in a paper have non-empty answers
export const findUnansweredQuestions = (questions = [], answers = {}) => {
  const list = Array.isArray(questions) ? questions : [];
  const ansMap = answers && typeof answers === 'object' ? answers : {};

  const unansweredNumbers = [];
  const unansweredKeys = [];

  list.forEach((q, idx) => {
    const key = q?.id ?? q?.question_number ?? idx;
    const rawVal = ansMap[key] ?? ansMap[String(key)];
    const cleaned = String(rawVal ?? '').trim();
    if (!cleaned) {
      unansweredNumbers.push(idx + 1);
      unansweredKeys.push(key);
    }
  });

  return {
    totalQuestions: list.length,
    answeredCount: list.length - unansweredNumbers.length,
    unansweredNumbers,
    unansweredKeys,
    allAnswered: list.length > 0 && unansweredNumbers.length === 0,
  };
};

export const normalizeToken = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

export const normalizeYearSemKey = (rawLabel) =>
  String(rawLabel || '')
    .toLowerCase()
    .replace(/[—–•·|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const formatCanonicalYearSemLabel = (rawLabel) =>
  String(rawLabel || '')
    .replace(/\s*[—–•·|-]\s*/g, ' — ')
    .replace(/\s+/g, ' ')
    .trim();

export const getYearSemesterHeading = (sub = {}) => {
  const sem = normalizeToken(
    sub.semester || sub.semester_label || sub.assignedSemester
  );
  const sec = normalizeToken(sub.section_key || sub.sectionKey);

  if (
    sec === 'y1_s1' ||
    sem === 'semester 1' ||
    sem.includes('first year — first') ||
    sem.includes('first year • first') ||
    sem.includes('first year - sem 1')
  ) {
    return 'First Year — First Semester';
  }
  if (
    sec === 'y1_s2' ||
    sem === 'semester 2' ||
    sem.includes('first year — second') ||
    sem.includes('first year • second') ||
    sem.includes('first year - sem 2')
  ) {
    return 'First Year — Second Semester';
  }
  if (
    sec === 'y2_s1' ||
    sem === 'semester 3' ||
    sem.includes('second year — first') ||
    sem.includes('second year • first') ||
    sem.includes('second year - sem 1')
  ) {
    return 'Second Year — First Semester';
  }
  if (
    sec === 'y2_s2' ||
    sem === 'semester 4' ||
    sem.includes('second year — second') ||
    sem.includes('second year • second') ||
    sem.includes('second year - sem 2')
  ) {
    return 'Second Year — Second Semester';
  }
  return sub.semester || sub.semester_label || 'Subjects';
};

export const groupSubjectsByYearSemester = (subjects = []) => {
  const groups = [];
  subjects.forEach((sub) => {
    const title = getYearSemesterHeading(sub);
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.title === title) {
      lastGroup.subjects.push(sub);
    } else {
      groups.push({ title, subjects: [sub] });
    }
  });
  return groups;
};

export const buildCurriculumIndex = (rawData = {}) => {
  const courses = Array.isArray(rawData.courses)
    ? [...rawData.courses].sort(
      (a, b) => (a.display_order || 0) - (b.display_order || 0)
    )
    : [];

  const sections = Array.isArray(rawData.sections)
    ? [...rawData.sections].sort(
      (a, b) => (a.display_order || 0) - (b.display_order || 0)
    )
    : [];

  const subjects = Array.isArray(rawData.subjects)
    ? [...rawData.subjects].sort(
      (a, b) => (a.display_order || 0) - (b.display_order || 0)
    )
    : [];

  const sectionsByTrack = {};
  const sectionByKey = {};
  sections.forEach((sec) => {
    const tk = String(sec.track_key || '').toLowerCase();
    if (!sectionsByTrack[tk]) {
      sectionsByTrack[tk] = [];
    }
    sectionsByTrack[tk].push(sec);
    sectionByKey[`${tk}::${sec.section_key}`] = sec;
  });

  const subjectsByTrack = {};
  const subjectLookup = new Map();

  subjects.forEach((sub) => {
    const tk = String(sub.track_key || '').toLowerCase();
    const sectionMeta = sectionByKey[`${tk}::${sub.section_key}`] || null;
    const enriched = {
      ...sub,
      track_key: tk,
      section_label: sectionMeta?.label || sub.section_key,
      section_badge: sectionMeta?.badge_code || '',
      telugu_label: sectionMeta?.telugu_label || '',
    };

    if (!subjectsByTrack[tk]) {
      subjectsByTrack[tk] = [];
    }
    subjectsByTrack[tk].push(enriched);

    const keysToRegister = [
      sub.subject_name,
      sub.subject_key,
      ...(Array.isArray(sub.aliases) ? sub.aliases : []),
    ];
    keysToRegister.forEach((k) => {
      const norm = normalizeToken(k);
      if (norm && !subjectLookup.has(norm)) {
        subjectLookup.set(norm, enriched);
      }
    });
  });

  return {
    courses,
    sections,
    subjects,
    sectionsByTrack,
    subjectsByTrack,
    subjectLookup,
  };
};

export const resolveCourseTrackKey = (studentCourse, courses = []) => {
  if (!courses.length) return '';
  const normCourse = normalizeToken(studentCourse);
  if (!normCourse) return courses[0].track_key;

  const exact = courses.find(
    (c) =>
      normalizeToken(c.track_key) === normCourse ||
      normalizeToken(c.course_name) === normCourse ||
      (Array.isArray(c.course_aliases) &&
        c.course_aliases.some((alias) => normalizeToken(alias) === normCourse))
  );
  if (exact) return exact.track_key;

  const partial = courses.find(
    (c) =>
      normCourse.includes(normalizeToken(c.course_name)) ||
      (Array.isArray(c.course_aliases) &&
        c.course_aliases.some((alias) =>
          normCourse.includes(normalizeToken(alias))
        ))
  );
  return partial ? partial.track_key : courses[0].track_key;
};

export const matchesSubjectRecord = (rawSubject, subjectRecord) => {
  const candidates =
    typeof rawSubject === 'object' && rawSubject !== null
      ? [
        rawSubject.subject,
        rawSubject.subject_name,
        rawSubject.subject_key,
      ]
      : [rawSubject];

  const normalizedTargets = candidates
    .map((item) => normalizeToken(item))
    .filter(Boolean);

  if (normalizedTargets.length === 0 || !subjectRecord) return false;

  const recordTokens = [
    subjectRecord.subject_name,
    subjectRecord.subject_key,
    ...(Array.isArray(subjectRecord.aliases) ? subjectRecord.aliases : []),
  ]
    .map((item) => normalizeToken(item))
    .filter(Boolean);

  return normalizedTargets.some((target) => recordTokens.includes(target));
};

export const findScheduleForSubject = (
  schedules = [],
  subjectRecord,
  batch = 'ALL',
  targetDate = ''
) => {
  const normBatch = isUnassignedBatchValue(batch)
    ? 'all'
    : normalizeToken(batch || 'ALL');
  const matching = schedules.filter(
    (row) =>
      matchesSubjectRecord(row, subjectRecord) &&
      (!targetDate || matchesScheduleDate(row.exam_date, targetDate))
  );
  if (!matching.length) return null;

  const exactBatch = matching.find(
    (row) => normalizeToken(row.batch) === normBatch
  );
  if (exactBatch) return exactBatch;

  return (
    matching.find((row) => normalizeToken(row.batch) === 'all') || matching[0]
  );
};

export const findSubmissionForSubject = (submissions = [], subjectRecord) =>
  submissions.find((sub) => matchesSubjectRecord(sub, subjectRecord)) || null;

export const formatStudentFullName = (student) => {
  if (!student) return '';
  if (student.full_name) return student.full_name;
  return [student.title_prefix, student.first_name, student.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
};

export const calculatePercentage = (score, totalMarks) => {
  const s = Number(score) || 0;
  const t = Number(totalMarks) || 0;
  if (t <= 0) return 0;
  return Math.round((s / t) * 100);
};

const ExaminationHelpers = {
  EXAM_WINDOW_START_HOUR,
  EXAM_WINDOW_END_HOUR,
  COLLEGE_TIMEZONE,
  normalizeCourseKey,
  isBtcCourse,
  isUnassignedBatchValue,
  isClosedHistoricalBatch,
  formatCourseWithOptionalBatch,
  getIstDateTimeParts,
  formatCurrentIstTime,
  getTodayDateString,
  normalizeScheduleDateIso,
  matchesScheduleDate,
  getEffectiveExamAnchorDate,
  validateCanEnableExam,
  getExamWindowStatus,
  findUnansweredQuestions,
  normalizeToken,
  normalizeYearSemKey,
  formatCanonicalYearSemLabel,
  getYearSemesterHeading,
  groupSubjectsByYearSemester,
  buildCurriculumIndex,
  resolveCourseTrackKey,
  matchesSubjectRecord,
  findScheduleForSubject,
  findSubmissionForSubject,
  formatStudentFullName,
  calculatePercentage,
};

export default ExaminationHelpers;