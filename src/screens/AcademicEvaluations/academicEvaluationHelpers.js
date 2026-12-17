/**
 * ============================================================================
 * @file src/screens/AcademicEvaluations/academicEvaluationHelpers.js
 * @description Pure utility helpers for Academic Evaluations & Students Grid.
 *              - Uses `courses`, `course_sections`, and `course_subjects`
 *                from PostgreSQL (ignores redundant `course_semester_subjects`).
 *              - Keeps BTC first in course filters; BTC has no Year or
 *                Semester (`—`), while Non-BTC courses always show Year and
 *                Semester options even before student data is saved.
 *              - Guards against blank or "To Be Assigned" batch placeholders
 *                while keeping database-provided batches as the source of truth.
 * ============================================================================
 */

// File upload & permissions limits shared across evaluation components
export const MAX_PROOF_FILE_MB = 35;
export const MAX_PROOF_FILE_BYTES = MAX_PROOF_FILE_MB * 1024 * 1024;
export const MAX_PERMISSIONS = 20;

// Default course ordering with BTC listed first before degree/diploma tracks
export const CANONICAL_COURSES_BTC_FIRST = [
  'BTC',
  'B.Th',
  'D.Th',
  'M.Min / M.Div',
  'M.Th',
];

// Default academic year and semester options for non-BTC tracks
export const CANONICAL_YEARS_ASC = ['Year 1', 'Year 2'];

export const CANONICAL_SEMESTERS_ASC = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
];

/**
 * Checks whether a batch label represents an unassigned or placeholder value
 * (e.g., blank string, dash, "To Be Assigned", or "Unassigned") rather
 * than an active batch from the database.
 */
export function isUnassignedBatchValue(batchLabel) {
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
}

/**
 * Deduplicates and sorts active batch labels from the database/records while
 * excluding unassigned placeholders and closed historical batches (Batches 1–7).
 */
export function filterAssignedBatches(batches = []) {
  const seen = new Set();
  const result = [];
  (Array.isArray(batches) ? batches : []).forEach((b) => {
    const clean = String(b ?? '').trim();
    if (
      isUnassignedBatchValue(clean) ||
      isClosedHistoricalBatch(clean)
    ) {
      return;
    }
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  });
  return result.sort(compareAscending);
}

// Natural ascending string comparison for roll numbers, batches, and labels
export function compareAscending(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

// Sorts courses so BTC always appears first, followed by remaining tracks
export function compareCoursesBtcFirst(a, b) {
  const isBtcA = /^btc$/i.test(String(a ?? '').trim());
  const isBtcB = /^btc$/i.test(String(b ?? '').trim());
  if (isBtcA && !isBtcB) return -1;
  if (!isBtcA && isBtcB) return 1;
  return compareAscending(a, b);
}

// Clamps subject permission counts to the allowed [0, MAX_PERMISSIONS] range
export function clampPermissions(rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return '0';
  const parsed = parseInt(String(rawVal), 10);
  if (Number.isNaN(parsed) || parsed < 0) return '0';
  if (parsed > MAX_PERMISSIONS) return String(MAX_PERMISSIONS);
  return String(parsed);
}

// Normalizes single legacy proof fields and multi-file arrays into { name, url } items
export function normalizeProofFiles(item) {
  if (Array.isArray(item?.proof_files) && item.proof_files.length > 0) {
    return item.proof_files
      .filter((f) => f && f.name)
      .map((f) => ({
        name: String(f.name),
        url: typeof f.url === 'string' ? f.url : '',
      }));
  }
  if (item?.video_file_name) {
    return [
      {
        name: String(item.video_file_name),
        url: typeof item.proof_file_url === 'string' ? item.proof_file_url : '',
      },
    ];
  }
  return [];
}

// Identifies closed historical batches (Batch 1 through Batch 7)
export function isClosedHistoricalBatch(batchLabel) {
  const match = String(batchLabel || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
}

// Normalizes varied course names into canonical curriculum track keys
export function normalizeCourseTrackKey(courseName) {
  const compact = String(courseName || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

  if (!compact) return '';
  if (compact === 'BTC' || compact.includes('BIBLETRAINING')) return 'btc';
  if (
    [
      'D.TH',
      'DTH',
      'B.TH',
      'BTH',
      'D.TH&B.TH',
      'D.TH/B.TH',
      'DTH_BTH',
      'DTH&BTH',
      'DTH/BTH',
    ].includes(compact)
  ) {
    return 'dth_bth';
  }
  if (
    [
      'M.MIN',
      'MMIN',
      'M.DIV',
      'MDIV',
      'M.MIN/M.DIV',
      'M.DIV&M.TH',
      'M.DIV/M.TH',
      'M.TH',
      'MTH',
      'MDIV_MTH',
      'MDIV&MTH',
      'MDIV/MTH',
    ].includes(compact)
  ) {
    return 'mdiv_mth';
  }
  return compact.toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

// Matches a database section/subject track_key against the active target track
function matchesTrackAlias(rawTrack, targetTrackKey) {
  const norm = normalizeCourseTrackKey(rawTrack);
  if (!norm) return false;
  if (norm === targetTrackKey) return true;

  if (
    targetTrackKey === 'dth_bth' &&
    (norm === 'dth' ||
      norm === 'bth' ||
      norm.includes('dth') ||
      norm.includes('bth'))
  ) {
    return true;
  }

  if (
    targetTrackKey === 'mdiv_mth' &&
    (norm === 'mdiv' ||
      norm === 'mmin' ||
      norm === 'mth' ||
      norm.includes('mdiv') ||
      norm.includes('mth'))
  ) {
    return true;
  }

  return false;
}

// Builds course filter options by combining canonical tracks with active DB courses
export function buildAscendingCourseOptions(catalogCourses = []) {
  const set = new Set(CANONICAL_COURSES_BTC_FIRST);

  (catalogCourses || []).forEach((c) => {
    if (c?.is_active === false) return;
    const raw = String(c?.course_name || '').trim();
    if (!raw) return;

    if (raw.includes('&')) {
      raw
        .split('&')
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((part) => {
          if (/^m\.?div$/i.test(part)) {
            set.add('M.Min / M.Div');
          } else {
            set.add(part);
          }
        });
    } else {
      set.add(raw);
    }
  });

  return Array.from(set).sort(compareCoursesBtcFirst);
}

// Builds ascending Year options for non-BTC students
export function buildAscendingYearOptions(enrichedStudents = []) {
  const set = new Set(CANONICAL_YEARS_ASC);
  (enrichedStudents || []).forEach((s) => {
    if (s?.isBtcStudent) return;
    const yr = String(s?.yearLabel || '').trim();
    if (yr && yr !== '—' && !/1\s*year\s*program/i.test(yr)) {
      set.add(yr);
    }
  });
  return Array.from(set).sort(compareAscending);
}

// Builds ascending Semester options for non-BTC students
export function buildAscendingSemesterOptions(enrichedStudents = []) {
  const set = new Set(CANONICAL_SEMESTERS_ASC);
  (enrichedStudents || []).forEach((s) => {
    if (s?.isBtcStudent) return;
    const sem = String(s?.semLabel || '').trim();
    if (sem && sem !== '—') {
      set.add(sem);
    }
  });
  return Array.from(set).sort(compareAscending);
}

// Resolves whether a student belongs to BTC (`—` for year/sem) or a multi-year track
export function resolveStudentYearAndSem(student) {
  const course = String(student?.course || '').trim();
  const batch = String(student?.batch || '').trim();
  const isBtc = /^btc$/i.test(course) || /\bbtc\b/i.test(course);

  if (isBtc) {
    return {
      isBtcStudent: true,
      yearLabel: '—',
      semLabel: '—',
    };
  }

  let evalArr = [];
  if (Array.isArray(student?.evaluations)) {
    evalArr = student.evaluations;
  } else if (
    typeof student?.evaluations === 'string' &&
    student.evaluations.trim()
  ) {
    try {
      evalArr = JSON.parse(student.evaluations);
    } catch {
      evalArr = [];
    }
  }

  const explicitYear = String(
    student?.year || student?.academic_year || ''
  ).trim();
  const explicitSem = String(
    student?.semester || student?.current_semester || ''
  ).trim();

  let yearLabel = explicitYear;
  if (!yearLabel) {
    const yearMatch = batch.match(
      /\b(Year\s*[12]|1st Year|2nd Year|First Year|Second Year)\b/i
    );
    if (yearMatch) {
      yearLabel = /2|second/i.test(yearMatch[1]) ? 'Year 2' : 'Year 1';
    } else if (course) {
      yearLabel = 'Year 1';
    } else {
      yearLabel = '—';
    }
  }

  let semLabel = explicitSem;
  if (!semLabel) {
    const semTokens = evalArr
      .map((ev) => String(ev?.semester || '').trim())
      .filter(Boolean);
    if (semTokens.length > 0) {
      semLabel = semTokens[semTokens.length - 1];
    }
  }

  if (!semLabel) {
    const semMatch = batch.match(/\b(Sem(?:ester)?\s*[1-4]|S[1-4])\b/i);
    semLabel = semMatch
      ? semMatch[1].replace(/^S(\d)$/i, 'Semester $1')
      : 'Semester 1';
  }

  return {
    isBtcStudent: false,
    yearLabel,
    semLabel,
  };
}

// Groups active PostgreSQL sections and subjects into ordered columns for a course
export function buildCourseSectionsFromDb(catalog, targetCourseName) {
  const trackKey = normalizeCourseTrackKey(targetCourseName);
  const isBtc = trackKey === 'btc';

  let rawSections = (catalog?.sections || []).filter((sec) =>
    matchesTrackAlias(sec?.track_key, trackKey)
  );

  let rawSubjects = (catalog?.subjects || []).filter(
    (sub) =>
      sub?.is_active !== false && matchesTrackAlias(sub?.track_key, trackKey)
  );

  // Keep BTC limited to the three core sections when structured keys exist in DB
  if (isBtc) {
    const structuredBtcKeys = new Set([
      'OLD_TESTAMENT',
      'NEW_TESTAMENT',
      'LIFE_OF_CHRIST',
    ]);
    const hasStructuredBtc =
      rawSections.some((s) =>
        structuredBtcKeys.has(String(s.section_key || '').trim().toUpperCase())
      ) ||
      rawSubjects.some((s) =>
        structuredBtcKeys.has(String(s.section_key || '').trim().toUpperCase())
      );

    if (hasStructuredBtc) {
      rawSections = rawSections.filter((s) =>
        structuredBtcKeys.has(String(s.section_key || '').trim().toUpperCase())
      );
      rawSubjects = rawSubjects.filter((s) =>
        structuredBtcKeys.has(String(s.section_key || '').trim().toUpperCase())
      );
    }
  }

  const dbSections = rawSections.sort((a, b) => {
    const orderDiff =
      (Number(a.display_order) || 99) - (Number(b.display_order) || 99);
    return orderDiff !== 0 ? orderDiff : compareAscending(a.label, b.label);
  });

  const dbSubjects = rawSubjects.sort((a, b) => {
    const orderDiff =
      (Number(a.display_order) || 99) - (Number(b.display_order) || 99);
    return orderDiff !== 0
      ? orderDiff
      : compareAscending(a.subject_name, b.subject_name);
  });

  const sectionMap = new Map();

  dbSections.forEach((sec, idx) => {
    const rawKey = String(sec.section_key || `SEC_${idx + 1}`).trim();
    const normKey = rawKey.toUpperCase();
    sectionMap.set(normKey, {
      sectionKey: rawKey,
      badgeCode: sec.badge_code || normKey,
      formattedLabel: sec.label || rawKey.replace(/_/g, ' '),
      telugu_label: sec.telugu_label || '',
      display_order: Number(sec.display_order) || idx + 1,
      subjects: [],
      seenSubjectKeys: new Set(),
    });
  });

  dbSubjects.forEach((sub, idx) => {
    const rawSecKey = String(
      sub.section_key || sub.semester || 'GENERAL'
    ).trim();
    const normSecKey = rawSecKey.toUpperCase();
    const subUniqueKey = String(sub.subject_key || sub.subject_name || idx)
      .trim()
      .toUpperCase();

    if (!sectionMap.has(normSecKey)) {
      sectionMap.set(normSecKey, {
        sectionKey: rawSecKey,
        badgeCode: sub.badge_code || normSecKey.slice(0, 6),
        formattedLabel: rawSecKey.replace(/_/g, ' '),
        telugu_label: '',
        display_order: 99,
        subjects: [],
        seenSubjectKeys: new Set(),
      });
    }

    const bucket = sectionMap.get(normSecKey);
    if (!bucket.seenSubjectKeys.has(subUniqueKey)) {
      bucket.seenSubjectKeys.add(subUniqueKey);
      bucket.subjects.push(sub);
    }
  });

  return Array.from(sectionMap.values()).sort((a, b) => {
    const orderDiff = a.display_order - b.display_order;
    return orderDiff !== 0
      ? orderDiff
      : compareAscending(a.formattedLabel, b.formattedLabel);
  });
}