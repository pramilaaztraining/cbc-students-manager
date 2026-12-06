/**
 * @file ExaminationHelpers.js
 * @description Curriculum hierarchy normalizers, Year & Semester column groupers,
 * alias matchers, 7:00 AM – 10:00 PM IST exam availability & scheduling validation checks,
 * completion checks, BTC-only batch helpers, and score/date helpers.
 */

export const EXAM_WINDOW_START_HOUR = 7;  // 7:00 AM (07:00)
export const EXAM_WINDOW_END_HOUR = 22;   // 10:00 PM (22:00)
export const COLLEGE_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns true ONLY when the course or track key represents BTC.
 * Non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th) do not use batches.
 */
export const isBtcCourse = (courseOrTrack) => {
  const compact = String(courseOrTrack || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return compact === 'BTC';
};

/**
 * Formats course and batch together for BTC, or course alone for non-BTC courses.
 */
export const formatCourseWithOptionalBatch = (course, batch) => {
  const cleanCourse = String(course || '').trim();
  const cleanBatch = String(batch || '').trim();
  if (isBtcCourse(cleanCourse) && cleanBatch && cleanBatch.toUpperCase() !== 'ALL') {
    return `${cleanCourse} • ${cleanBatch}`;
  }
  return cleanCourse || '—';
};

/**
 * Extracts exact YYYY-MM-DD, 24-hour (0-23), and minute (0-59) in IST (Asia/Kolkata)
 * with fallback to local device clock if Intl timeZone is unavailable.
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

export const getTodayDateString = () => {
  return getIstDateTimeParts(new Date()).isoDate;
};

/**
 * Normalizes any scheduledDate input (YYYY-MM-DD string, ISO timestamp, or Date instance)
 * into a clean YYYY-MM-DD string in IST.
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

export const matchesScheduleDate = (rowDate, targetDate) => {
  if (!targetDate) return true;
  const normTarget = normalizeScheduleDateIso(targetDate, targetDate);
  const normRow = normalizeScheduleDateIso(rowDate, '');
  return Boolean(normRow && normRow === normTarget);
};

/**
 * Validates whether an examiner (Admin/Faculty) is allowed to ENABLE an exam
 * for `scheduledDate` at the current IST time.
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

  const currentTotalMinutes = hour * 60 + minute;
  const startTotalMinutes = EXAM_WINDOW_START_HOUR * 60;
  const endTotalMinutes = EXAM_WINDOW_END_HOUR * 60;

  if (currentTotalMinutes < startTotalMinutes) {
    return {
      allowed: false,
      reason: 'BEFORE_7AM',
      message:
        'Cannot enable exam before 7:00 AM. Exams can only be enabled during active exam hours (7:00 AM – 10:00 PM IST).',
    };
  }

  if (currentTotalMinutes >= endTotalMinutes) {
    return {
      allowed: false,
      reason: 'AFTER_10PM',
      message:
        'Cannot enable exam after 10:00 PM. Today’s exam schedule window (7:00 AM – 10:00 PM IST) is over.',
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
 * Active only on `scheduledDate` between 7:00 AM (07:00) and 9:59:59 PM (before 22:00) IST.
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
      badgeText: `🕒 Scheduled (${dateStr} • 7:00 AM – 10:00 PM)`,
      buttonText: 'Opens 7:00 AM',
    };
  }

  const currentTotalMinutes = hour * 60 + minute;
  const startTotalMinutes = EXAM_WINDOW_START_HOUR * 60;
  const endTotalMinutes = EXAM_WINDOW_END_HOUR * 60;

  if (currentTotalMinutes < startTotalMinutes) {
    return {
      isOpen: false,
      reason: 'BEFORE_7AM',
      badgeText: '🕒 Disabled until 7:00 AM (Active 7:00 AM – 10:00 PM)',
      buttonText: 'Disabled until 7:00 AM',
    };
  }

  if (currentTotalMinutes >= endTotalMinutes) {
    return {
      isOpen: false,
      reason: 'AFTER_10PM',
      badgeText: '🔒 Disabled (10:00 PM – 7:00 AM)',
      buttonText: 'Disabled (10:00 PM – 7:00 AM)',
    };
  }

  return {
    isOpen: true,
    reason: 'OPEN',
    badgeText: '✓ Enabled Today (Auto-disables at 10:00 PM)',
    buttonText: 'Start Exam (Closes 10:00 PM)',
  };
};

/**
 * Checks all active questions against `answers` map and returns 1-based unanswered
 * question numbers and question keys/IDs.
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

export const normalizeToken = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Resolves a subject's semester / section_key into a standardized Year & Semester heading.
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
 * Groups an ordered list of subjects into contiguous Year & Semester column groups.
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
 * Resolves a student's enrolled `course` string to the matching `track_key` in `courses`.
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
 * Matches an exam schedule or submission `subject` string to a subject object.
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
 * Finds the schedule row for a subject, batch, and optional target date (preferring exact batch over 'ALL').
 */
export const findScheduleForSubject = (
  schedules = [],
  subjectRecord,
  batch = 'ALL',
  targetDate = ''
) => {
  const normBatch = normalizeToken(batch || 'ALL');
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
 * Finds a student's submission for a given subject record (matching canonical name or aliases).
 */
export const findSubmissionForSubject = (submissions = [], subjectRecord) =>
  submissions.find((sub) => matchesSubjectRecord(sub.subject, subjectRecord)) || null;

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