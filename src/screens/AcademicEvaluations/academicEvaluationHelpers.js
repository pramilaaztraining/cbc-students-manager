/**
 * ============================================================================
 * @file src/screens/AcademicEvaluations/academicEvaluationHelpers.js
 * @description Database-driven helpers for Academic Evaluations & Students Grid.
 *              - Reads courses, sections, subjects, batches, years, and
 *                semesters from database/catalog/student records rather than
 *                hardcoding track merges or fixed curriculum lists.
 *              - Deduplicates subjects cleanly by normalized subject name/key
 *                so repeated rows never render twice.
 *              - Excludes blank / "To Be Assigned" batch placeholders and
 *                closed historical batches (Batches 1–7).
 *              - Enforces PDF-only notes proof validation (MIME, size, %PDF-)
 *                and strips inline base64 data URLs from proof metadata.
 * ============================================================================
 */

// File upload & permissions limits shared across evaluation components
export const MAX_PROOF_FILE_MB = 25;
export const MAX_PROOF_FILE_BYTES = MAX_PROOF_FILE_MB * 1024 * 1024;
export const MAX_PERMISSIONS = 20;

// Fallback options used only when the database provides no rows yet
const FALLBACK_YEARS_ASC = ['Year 1', 'Year 2'];
const FALLBACK_SEMESTERS_ASC = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
];

/**
 * Checks whether a batch label represents an unassigned or placeholder value.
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

// Identifies closed historical batches (Batch 1 through Batch 7)
export function isClosedHistoricalBatch(batchLabel) {
  const match = String(batchLabel || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
}

// Natural ascending string comparison for roll numbers, batches, and labels
export function compareAscending(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

// Sorts courses so BTC appears first when present, followed by remaining DB courses
export function compareCoursesBtcFirst(a, b) {
  const isBtcA = /^btc$/i.test(String(a ?? '').trim());
  const isBtcB = /^btc$/i.test(String(b ?? '').trim());
  if (isBtcA && !isBtcB) return -1;
  if (!isBtcA && isBtcB) return 1;
  return compareAscending(a, b);
}

/**
 * Deduplicates and sorts active batch labels from DB/student data while
 * excluding unassigned placeholders and closed historical batches.
 */
export function filterAssignedBatches(batches = []) {
  const seen = new Set();
  const result = [];
  (Array.isArray(batches) ? batches : []).forEach((b) => {
    const clean = String(b ?? '').trim();
    if (isUnassignedBatchValue(clean) || isClosedHistoricalBatch(clean)) {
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

// Normalizes a subject name/key for case- and whitespace-insensitive deduplication
export function normalizeSubjectLookupKey(subOrKey) {
  if (subOrKey && typeof subOrKey === 'object') {
    const nameKey = String(subOrKey.subject_name || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
    if (nameKey) return nameKey;
    return String(subOrKey.subject_key || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, ' ');
  }
  return String(subOrKey ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

// Clamps subject permission counts to the allowed [0, MAX_PERMISSIONS] range
export function clampPermissions(rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return '0';
  const parsed = parseInt(String(rawVal), 10);
  if (Number.isNaN(parsed) || parsed < 0) return '0';
  if (parsed > MAX_PERMISSIONS) return String(MAX_PERMISSIONS);
  return String(parsed);
}

// Detects inline base64 data URLs so they are stripped from state & payloads
function isInlineDataUrl(url) {
  return typeof url === 'string' && /^data:[^;]+;base64,/i.test(url.trim());
}

// Normalizes single legacy proof fields and multi-file arrays into metadata items
// (strips inline base64 URLs and preserves storage_key / mime_type / size_bytes)
export function normalizeProofFiles(item) {
  if (Array.isArray(item?.proof_files) && item.proof_files.length > 0) {
    return item.proof_files
      .filter((f) => f && f.name)
      .map((f) => {
        const rawUrl = typeof f.url === 'string' ? f.url : '';
        return {
          name: String(f.name),
          url: isInlineDataUrl(rawUrl) ? '' : rawUrl,
          storage_key: typeof f.storage_key === 'string' ? f.storage_key : '',
          mime_type: typeof f.mime_type === 'string' ? f.mime_type : '',
          size_bytes: Number(f.size_bytes) || 0,
        };
      });
  }
  if (item?.video_file_name) {
    const rawUrl =
      typeof item.proof_file_url === 'string' ? item.proof_file_url : '';
    return [
      {
        name: String(item.video_file_name),
        url: isInlineDataUrl(rawUrl) ? '' : rawUrl,
        storage_key:
          typeof item.proof_storage_key === 'string'
            ? item.proof_storage_key
            : '',
        mime_type: '',
        size_bytes: 0,
      },
    ];
  }
  return [];
}

// Validates PDF notes proof client-side: MIME/extension, MAX_PROOF_FILE_BYTES, and %PDF- header
export async function validatePdfProofFile(file) {
  if (!file) {
    return { ok: false, reason: 'No file selected.' };
  }

  const lowerName = String(file.name || '').toLowerCase();
  const isPdf =
    file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  if (!isPdf) {
    return {
      ok: false,
      reason: `${file.name}: Only PDF files are allowed for notes submission proof.`,
    };
  }

  if (file.size <= 0 || file.size > MAX_PROOF_FILE_BYTES) {
    return {
      ok: false,
      reason: `${file.name}: File must be between 1 byte and ${MAX_PROOF_FILE_MB} MB.`,
    };
  }

  const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const magic = String.fromCharCode(...headerBytes);
  if (magic !== '%PDF-') {
    return {
      ok: false,
      reason: `${file.name}: Invalid PDF file header (%PDF- missing).`,
    };
  }

  return { ok: true };
}

// Normalizes a course or track identifier without merging distinct courses
export function normalizeCourseTrackKey(courseOrTrack) {
  return String(courseOrTrack || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Checks whether a DB row's track_key / course_name matches the selected course
function matchesCourseTrack(item, targetCourseName) {
  const targetRaw = String(targetCourseName || '').trim().toLowerCase();
  if (!targetRaw || targetRaw === 'all') return true;

  const targetNorm = normalizeCourseTrackKey(targetRaw);
  const itemTrackRaw = String(item?.track_key || '').trim().toLowerCase();
  const itemTrackNorm = normalizeCourseTrackKey(itemTrackRaw);
  const itemCourseRaw = String(item?.course_name || item?.course || '')
    .trim()
    .toLowerCase();
  const itemCourseNorm = normalizeCourseTrackKey(itemCourseRaw);

  if (
    targetRaw === 'btc' ||
    targetNorm === 'btc' ||
    targetRaw.includes('bible training')
  ) {
    return (
      itemTrackRaw === 'btc' ||
      itemTrackNorm === 'btc' ||
      itemTrackRaw.includes('bible_training') ||
      itemCourseRaw === 'btc' ||
      itemCourseRaw.includes('bible training')
    );
  }

  return (
    (itemTrackRaw && (itemTrackRaw === targetRaw || itemTrackNorm === targetNorm)) ||
    (itemCourseRaw &&
      (itemCourseRaw === targetRaw || itemCourseNorm === targetNorm))
  );
}

// Builds course filter options from active DB courses
export function buildAscendingCourseOptions(catalogCourses = []) {
  const seen = new Map();

  (Array.isArray(catalogCourses) ? catalogCourses : []).forEach((c) => {
    if (c?.is_active === false) return;
    const raw = String(c?.course_name || '').trim();
    if (!raw) return;
    const key = raw.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, raw);
    }
  });

  return Array.from(seen.values()).sort(compareCoursesBtcFirst);
}

// Builds ascending Year options from non-BTC student/DB records (with fallback if none)
export function buildAscendingYearOptions(enrichedStudents = []) {
  const seen = new Map();
  (Array.isArray(enrichedStudents) ? enrichedStudents : []).forEach((s) => {
    if (s?.isBtcStudent) return;
    const yr = String(s?.yearLabel || '').trim();
    if (yr && yr !== '—' && !/1\s*year\s*program/i.test(yr)) {
      const key = yr.toLowerCase();
      if (!seen.has(key)) seen.set(key, yr);
    }
  });

  if (seen.size === 0) {
    return [...FALLBACK_YEARS_ASC];
  }
  return Array.from(seen.values()).sort(compareAscending);
}

// Builds ascending Semester options from non-BTC student/DB records (with fallback if none)
export function buildAscendingSemesterOptions(enrichedStudents = []) {
  const seen = new Map();
  (Array.isArray(enrichedStudents) ? enrichedStudents : []).forEach((s) => {
    if (s?.isBtcStudent) return;
    const sem = String(s?.semLabel || '').trim();
    if (sem && sem !== '—') {
      const key = sem.toLowerCase();
      if (!seen.has(key)) seen.set(key, sem);
    }
  });

  if (seen.size === 0) {
    return [...FALLBACK_SEMESTERS_ASC];
  }
  return Array.from(seen.values()).sort(compareAscending);
}

// Resolves Year and Semester from student/evaluation records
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
      /\b(Year\s*\d+|1st Year|2nd Year|3rd Year|First Year|Second Year|Third Year)\b/i
    );
    if (yearMatch) {
      const numMatch = yearMatch[1].match(/\d+/);
      if (numMatch) {
        yearLabel = `Year ${numMatch[0]}`;
      } else if (/second/i.test(yearMatch[1])) {
        yearLabel = 'Year 2';
      } else if (/third/i.test(yearMatch[1])) {
        yearLabel = 'Year 3';
      } else {
        yearLabel = 'Year 1';
      }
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
    const semMatch = batch.match(/\b(Sem(?:ester)?\s*\d+|S\d+)\b/i);
    semLabel = semMatch
      ? semMatch[1].replace(/^S(\d+)$/i, 'Semester $1')
      : 'Semester 1';
  }

  return {
    isBtcStudent: false,
    yearLabel,
    semLabel,
  };
}

// Groups active PostgreSQL sections and deduplicated subjects for a course
export function buildCourseSectionsFromDb(catalog, targetCourseName) {
  const rawSections = (catalog?.sections || []).filter((sec) =>
    matchesCourseTrack(sec, targetCourseName)
  );

  const rawSubjects = (catalog?.subjects || []).filter(
    (sub) =>
      sub?.is_active !== false && matchesCourseTrack(sub, targetCourseName)
  );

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
    if (!sectionMap.has(normKey)) {
      sectionMap.set(normKey, {
        sectionKey: rawKey,
        badgeCode: sec.badge_code || normKey,
        formattedLabel: sec.label || rawKey.replace(/_/g, ' '),
        telugu_label: sec.telugu_label || '',
        display_order: Number(sec.display_order) || idx + 1,
        subjects: [],
      });
    }
  });

  const globalSeenSubjects = new Set();

  dbSubjects.forEach((sub, idx) => {
    const rawSecKey = String(
      sub.section_key || sub.semester || 'GENERAL'
    ).trim();
    const normSecKey = rawSecKey.toUpperCase();
    const dedupKey =
      normalizeSubjectLookupKey(sub) ||
      String(sub.subject_key || sub.subject_name || idx)
        .trim()
        .toLowerCase();

    if (!dedupKey || globalSeenSubjects.has(dedupKey)) {
      return;
    }
    globalSeenSubjects.add(dedupKey);

    if (!sectionMap.has(normSecKey)) {
      sectionMap.set(normSecKey, {
        sectionKey: rawSecKey,
        badgeCode: sub.badge_code || normSecKey.slice(0, 6),
        formattedLabel: rawSecKey.replace(/_/g, ' '),
        telugu_label: '',
        display_order: 99,
        subjects: [],
      });
    }

    sectionMap.get(normSecKey).subjects.push(sub);
  });

  return Array.from(sectionMap.values()).sort((a, b) => {
    const orderDiff = a.display_order - b.display_order;
    return orderDiff !== 0
      ? orderDiff
      : compareAscending(a.formattedLabel, b.formattedLabel);
  });
}