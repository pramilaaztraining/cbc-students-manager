/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/ExaminationHelpers.js
 * @description Shared curriculum normalizers, canonical Year & Semester
 *              groupers, subject/schedule/submission matchers, 7:00 AM –
 *              6:00 AM IST exam availability & scheduling validation checks
 *              (locked 6:00 AM – 6:59 AM IST), completion checks, BTC-only
 *              batch helpers, and score/date utilities.
 * ============================================================================
 */

export const EXAM_WINDOW_START_HOUR = 7; // 7:00 AM IST (07:00)
export const EXAM_WINDOW_END_HOUR = 6;   // 6:00 AM IST next day (06:00)
export const COLLEGE_TIMEZONE = 'Asia/Kolkata';

/**
 * Normalizes a course name or track key into a canonical comparison key
 * (collapsing whitespace and unifying M.Min / M.Div variants).
 *
 * @param {string} val - Raw course label or track key
 * @returns {string} Canonical uppercase key
 */
export const normalizeCourseKey = (val) => {
  const compact = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!compact) return '';
  if (compact === 'M.MIN' || compact === 'M.DIV' || compact === 'M.MIN/M.DIV') {
    return 'M.MIN/M.DIV';
  }
  return compact;
};

/**
 * Returns true ONLY when the course or track key represents BTC.
 * Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) do not use batches.
 *
 * @param {string} courseOrTrack - Course label or track key
 * @returns {boolean} True when BTC
 */
export const isBtcCourse = (courseOrTrack) => {
  const compact = String(courseOrTrack || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return compact === 'BTC';
};

/**
 * Returns true when a batch label is blank, a placeholder dash, or an
 * unassigned marker rather than a real database batch.
 *
 * @param {string} batchLabel - Raw batch string
 * @returns {boolean} True when unassigned/placeholder
 */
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

/**
 * Returns true for closed historical batches (Batch 1 through Batch 7).
 *
 * @param {string} batchLabel - Raw batch string
 * @returns {boolean} True when Batch 1–7
 */
export const isClosedHistoricalBatch = (batchLabel) => {
  const match = String(batchLabel || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
};

/**
 * Formats course and batch together for BTC, or returns the course alone
 * for non-BTC programs.
 *
 * @param {string} course - Course name
 * @param {string} batch - Optional BTC batch label
 * @returns {string} Formatted display string
 */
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

/**
 * Extracts exact YYYY-MM-DD, 24-hour (0-23), and minute (0-59) in IST
 * (Asia/Kolkata) with fallback to local device clock if Intl timeZone is
 * unavailable.
 *
 * @param {Date} [now=new Date()] - Reference timestamp
 * @returns {{ isoDate: string, hour: number, minute: number }} IST parts
 */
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

/**
 * Returns today's date string in YYYY-MM-DD format (IST).
 *
 * @returns {string} Current IST ISO date
 */
export const getTodayDateString = () => {
  return getIstDateTimeParts(new Date()).isoDate;
};

/**
 * Normalizes any scheduledDate input (YYYY-MM-DD string, ISO timestamp, or
 * Date instance) into a clean YYYY-MM-DD string in IST.
 *
 * @param {string|Date} scheduledDate - Raw date value
 * @param {string} fallbackIso - Fallback YYYY-MM-DD string
 * @returns {string} Normalized YYYY-MM-DD string
 */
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

/**
 * Compares a schedule row's date against a target YYYY-MM-DD date string.
 *
 * @param {string|Date} rowDate - Schedule row date
 * @param {string} targetDate - Target YYYY-MM-DD date
 * @returns {boolean} True when dates match
 */
export const matchesScheduleDate = (rowDate, targetDate) => {
  if (!targetDate) return true;
  const normTarget = normalizeScheduleDateIso(targetDate, targetDate);
  const normRow = normalizeScheduleDateIso(rowDate, '');
  return Boolean(normRow && normRow === normTarget);
};

/**
 * Checks if current IST minute-of-day is inside the active window
 * (7:00 AM through 5:59 AM IST; locked only during 6:00 AM – 6:59 AM IST).
 *
 * @param {number} hour - 24-hour IST hour (0-23)
 * @param {number} minute - Minute (0-59)
 * @returns {boolean} True when inside active exam hours
 */
const isWithinActiveIstHours = (hour, minute) => {
  const totalMinutes = hour * 60 + minute;
  const startTotalMinutes = EXAM_WINDOW_START_HOUR * 60; // 420 (07:00)
  const lockEndTotalMinutes = EXAM_WINDOW_END_HOUR * 60;  // 360 (06:00)
  return totalMinutes >= startTotalMinutes || totalMinutes < lockEndTotalMinutes;
};

/**
 * Validates whether an examiner (Admin/Faculty) is allowed to ENABLE an exam
 * for `scheduledDate` at the current IST time (active 7:00 AM – 6:00 AM IST;
 * locked 6:00 AM – 6:59 AM IST).
 *
 * @param {string|Date} scheduledDate - Target exam date
 * @param {Date} [now=new Date()] - Current clock
 * @returns {{ allowed: boolean, reason: string, message: string }} Validation result
 */
export const validateCanEnableExam = (scheduledDate, now = new Date()) => {
  const { isoDate: todayIso, hour, minute } = getIstDateTimeParts(now);
  const dateStr = normalizeScheduleDateIso(scheduledDate, todayIso);

  if (dateStr < todayIso) {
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

/**
 * Evaluates whether an enabled exam schedule is currently open for students.
 * Active on `scheduledDate` from 7:00 AM through 5:59 AM IST (locked only
 * during 6:00 AM – 6:59 AM IST).
 *
 * @param {string|Date} scheduledDate - Target exam date
 * @param {boolean} isEnabled - Schedule toggle flag
 * @param {Date} [now=new Date()] - Current clock
 * @returns {{ isOpen: boolean, reason: string, badgeText: string, buttonText: string }}
 */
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

  if (dateStr < todayIso) {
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

/**
 * Checks all active questions against `answers` map and returns 1-based
 * unanswered question numbers and question keys/IDs.
 *
 * @param {Array<Object>} questions - Active exam questions
 * @param {Object} answers - Student's selected options keyed by question ID
 * @returns {Object} Completion summary
 */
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

/**
 * Normalizes a text string for case-insensitive comparison.
 *
 * @param {string} val - Input string
 * @returns {string} Trimmed lowercase single-spaced string
 */
export const normalizeToken = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Normalizes Year / Semester labels across separator variants (`—`, `–`, `-`,
 * `•`, `·`, `|`) and case differences so duplicate semester entries never
 * appear in dropdowns or filters.
 *
 * @param {string} rawLabel - Raw Year / Semester label
 * @returns {string} Canonical deduplication/lookup key
 */
export const normalizeYearSemKey = (rawLabel) =>
  String(rawLabel || '')
    .toLowerCase()
    .replace(/[—–•·|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Formats a Year / Semester label consistently using `' — '` between parts.
 *
 * @param {string} rawLabel - Raw Year / Semester label
 * @returns {string} Cleanly formatted label
 */
export const formatCanonicalYearSemLabel = (rawLabel) =>
  String(rawLabel || '')
    .replace(/\s*[—–•·|-]\s*/g, ' — ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Resolves a subject's semester / section_key into a standardized Year &
 * Semester heading.
 *
 * @param {Object} sub - Subject record
 * @returns {string} Standardized heading
 */
export const getYearSemesterHeading = (sub = {}) => {
  const sem = normalizeToken(sub.semester || sub.semester_label || sub.assignedSemester);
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

/**
 * Groups an ordered list of subjects into contiguous Year & Semester groups.
 *
 * @param {Array<Object>} subjects - Ordered subject records
 * @returns {Array<{ title: string, subjects: Array<Object> }>} Grouped list
 */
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

/**
 * Normalizes raw `/api/curriculum` response into lookup maps and sorted arrays.
 *
 * @param {Object} rawData - API payload containing courses, sections, subjects
 * @returns {Object} Normalized curriculum index
 */
export const buildCurriculumIndex = (rawData = {}) => {
  const courses = Array.isArray(rawData.courses)
    ? [...rawData.courses].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    : [];

  const sections = Array.isArray(rawData.sections)
    ? [...rawData.sections].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    : [];

  const subjects = Array.isArray(rawData.subjects)
    ? [...rawData.subjects].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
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

/**
 * Resolves a student's enrolled `course` string to the matching `track_key`
 * in `courses`.
 *
 * @param {string} studentCourse - Student's course label
 * @param {Array<Object>} courses - Available curriculum tracks
 * @returns {string} Resolved track key
 */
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
        c.course_aliases.some((alias) => normCourse.includes(normalizeToken(alias))))
  );
  return partial ? partial.track_key : courses[0].track_key;
};

/**
 * Matches an exam schedule or submission `subject` string to a subject record
 * (checking canonical `subject_name`, `subject_key`, and `aliases`).
 *
 * @param {string} rawSubjectName - Raw subject label
 * @param {Object} subjectRecord - Curriculum subject object
 * @returns {boolean} True when matched
 */
export const matchesSubjectRecord = (rawSubjectName, subjectRecord) => {
  const target = normalizeToken(rawSubjectName);
  if (!target || !subjectRecord) return false;

  if (normalizeToken(subjectRecord.subject_name) === target) return true;
  if (normalizeToken(subjectRecord.subject_key) === target) return true;
  if (
    Array.isArray(subjectRecord.aliases) &&
    subjectRecord.aliases.some((a) => normalizeToken(a) === target)
  ) {
    return true;
  }
  return false;
};

/**
 * Finds the schedule row for a subject, batch, and optional target date
 * (preferring exact batch match over `'ALL'`).
 *
 * @param {Array<Object>} schedules - All schedule rows
 * @param {Object} subjectRecord - Subject object
 * @param {string} [batch='ALL'] - Target BTC batch or 'ALL'
 * @param {string} [targetDate=''] - Target YYYY-MM-DD date
 * @returns {Object|null} Matching schedule row
 */
export const findScheduleForSubject = (
  schedules = [],
  subjectRecord,
  batch = 'ALL',
  targetDate = ''
) => {
  const normBatch =
    isUnassignedBatchValue(batch) ? 'all' : normalizeToken(batch || 'ALL');
  const matching = schedules.filter(
    (row) =>
      matchesSubjectRecord(row.subject, subjectRecord) &&
      (!targetDate || matchesScheduleDate(row.exam_date, targetDate))
  );
  if (!matching.length) return null;

  const exactBatch = matching.find((row) => normalizeToken(row.batch) === normBatch);
  if (exactBatch) return exactBatch;

  return matching.find((row) => normalizeToken(row.batch) === 'all') || matching[0];
};

/**
 * Finds a student's submission for a given subject record (matching canonical
 * name or aliases).
 *
 * @param {Array<Object>} submissions - Student submission rows
 * @param {Object} subjectRecord - Curriculum subject object
 * @returns {Object|null} Matching submission row
 */
export const findSubmissionForSubject = (submissions = [], subjectRecord) =>
  submissions.find((sub) => matchesSubjectRecord(sub.subject, subjectRecord)) || null;

/**
 * Formats a student's full display name from title prefix, first name, and
 * last name.
 *
 * @param {Object} student - Student record
 * @returns {string} Full name
 */
export const formatStudentFullName = (student) => {
  if (!student) return '';
  if (student.full_name) return student.full_name;
  return [student.title_prefix, student.first_name, student.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
};

/**
 * Calculates rounded percentage score.
 *
 * @param {number} score - Earned marks
 * @param {number} totalMarks - Maximum marks
 * @returns {number} Integer percentage (0–100)
 */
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
  getTodayDateString,
  normalizeScheduleDateIso,
  matchesScheduleDate,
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