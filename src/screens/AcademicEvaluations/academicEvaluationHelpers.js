/**
 * ============================================================================
 * @file src/screens/AcademicEvaluations/academicEvaluationHelpers.js
 * @description Database-driven helpers for Academic Evaluations & Students Grid.
 *              - Reads courses, sections, subjects, batches, years, and
 *                semesters from database/catalog/student records rather than
 *                hardcoding track merges or fixed curriculum lists.
 *              - Resolves legacy/short course names (e.g., `dth`, `bth`, `mth`)
 *                to their canonical `track_key` using `catalog.courses` aliases.
 *              - Deduplicates subjects cleanly by normalized subject name/key
 *                so repeated rows never render twice.
 *              - Excludes blank / "To Be Assigned" batch placeholders and
 *                closed historical batches (Batches 1–7).
 *              - Enforces PDF-only notes proof validation (MIME, size, %PDF-)
 *                and strips inline base64 data URLs from proof metadata.
 * ============================================================================
 */

import {
  MAX_PROOF_FILE_MB,
  MAX_PROOF_FILE_BYTES,
  MAX_PERMISSIONS,
} from '../../utils/fileValidation';

export {
  MAX_PROOF_FILE_MB,
  MAX_PROOF_FILE_BYTES,
  MAX_PERMISSIONS,
};

// Fallback options used only when the database provides no rows yet
const FALLBACK_YEARS_ASC = ['Year 1', 'Year 2'];
const FALLBACK_SEMESTERS_ASC = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
];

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

export function isClosedHistoricalBatch(batchLabel) {
  const match = String(batchLabel || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
}

export function compareAscending(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function compareCoursesBtcFirst(a, b) {
  const isBtcA = /^btc$/i.test(String(a ?? '').trim());
  const isBtcB = /^btc$/i.test(String(b ?? '').trim());
  if (isBtcA && !isBtcB) return -1;
  if (!isBtcA && isBtcB) return 1;
  return compareAscending(a, b);
}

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

export function clampPermissions(rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return '0';
  const parsed = parseInt(String(rawVal), 10);
  if (Number.isNaN(parsed) || parsed < 0) return '0';
  if (parsed > MAX_PERMISSIONS) return String(MAX_PERMISSIONS);
  return String(parsed);
}

function isInlineDataUrl(url) {
  return typeof url === 'string' && /^data:[^;]+;base64,/i.test(url.trim());
}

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

export async function validatePdfProofFile(file) {
  if (!file) {
    return { ok: false, reason: 'No file selected.' };
  }

  const lowerName = String(file.name || '').toLowerCase();
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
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

export function normalizeCourseTrackKey(courseOrTrack) {
  return String(courseOrTrack || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function buildCourseAliasMap(catalogCourses = []) {
  const aliasToTrack = new Map();

  (Array.isArray(catalogCourses) ? catalogCourses : []).forEach((course) => {
    const trackKey = normalizeCourseTrackKey(
      course?.track_key || course?.course_name
    );
    if (!trackKey) return;

    aliasToTrack.set(trackKey, trackKey);
    const nameKey = normalizeCourseTrackKey(course?.course_name);
    if (nameKey) aliasToTrack.set(nameKey, trackKey);

    (Array.isArray(course?.course_aliases) ? course.course_aliases : []).forEach(
      (alias) => {
        const aliasKey = normalizeCourseTrackKey(alias);
        if (aliasKey) aliasToTrack.set(aliasKey, trackKey);
      }
    );
  });

  if (!aliasToTrack.has('dth') && aliasToTrack.has('dth_bth')) {
    aliasToTrack.set('dth', 'dth_bth');
  }
  if (!aliasToTrack.has('bth') && aliasToTrack.has('dth_bth')) {
    aliasToTrack.set('bth', 'dth_bth');
  }
  if (!aliasToTrack.has('mth') && aliasToTrack.has('mdiv_mth')) {
    aliasToTrack.set('mth', 'mdiv_mth');
  }
  if (!aliasToTrack.has('mdiv') && aliasToTrack.has('mdiv_mth')) {
    aliasToTrack.set('mdiv', 'mdiv_mth');
  }
  if (!aliasToTrack.has('mmin') && aliasToTrack.has('mdiv_mth')) {
    aliasToTrack.set('mmin', 'mdiv_mth');
  }
  if (!aliasToTrack.has('mdiv_mmin') && aliasToTrack.has('mdiv_mth')) {
    aliasToTrack.set('mdiv_mmin', 'mdiv_mth');
  }

  return aliasToTrack;
}

function resolveCanonicalTrack(value, aliasMap) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return '';
  const norm = normalizeCourseTrackKey(raw);
  if (raw === 'btc' || norm === 'btc' || raw.includes('bible training')) {
    return aliasMap.get('btc') || 'btc';
  }
  if (norm === 'dth' || norm === 'bth' || norm === 'dth_bth') {
    return aliasMap.get('dth_bth') || 'dth_bth';
  }
  if (
    norm === 'mmin' ||
    norm === 'mdiv' ||
    norm === 'mth' ||
    norm === 'mdiv_mmin' ||
    norm === 'mdiv_mth'
  ) {
    return aliasMap.get('mdiv_mth') || 'mdiv_mth';
  }
  return aliasMap.get(norm) || aliasMap.get(raw) || norm;
}

function matchesCourseTrack(item, targetCourseName, aliasMap) {
  const targetRaw = String(targetCourseName || '').trim().toLowerCase();
  if (!targetRaw || targetRaw === 'all') return true;

  const targetTrack = resolveCanonicalTrack(targetRaw, aliasMap);
  const itemTrack = resolveCanonicalTrack(item?.track_key, aliasMap);
  const itemCourse = resolveCanonicalTrack(
    item?.course_name || item?.course || item?.course_code,
    aliasMap
  );
  const sectionKey = String(item?.section_key || '').trim().toLowerCase();

  if (targetTrack === 'btc') {
    return (
      itemTrack === 'btc' ||
      itemCourse === 'btc' ||
      String(item?.track_key || '').toLowerCase().includes('btc') ||
      String(item?.track_key || '').toLowerCase().includes('bible_training') ||
      /^(ot|nt|loc|btc)_/i.test(sectionKey)
    );
  }

  return (
    (itemTrack && itemTrack === targetTrack) ||
    (itemCourse && itemCourse === targetTrack)
  );
}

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

export function buildCourseSectionsFromDb(
  catalog,
  targetCourseName,
  catalogCourses = catalog?.courses
) {
  const aliasMap = buildCourseAliasMap(catalogCourses);

  const rawSections = (catalog?.sections || []).filter((sec) =>
    matchesCourseTrack(sec, targetCourseName, aliasMap)
  );

  const rawSubjects = (catalog?.subjects || []).filter(
    (sub) =>
      sub?.is_active !== false &&
      matchesCourseTrack(sub, targetCourseName, aliasMap)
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
      sub.section_key || sub.section_label || sub.semester || 'GENERAL'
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
        formattedLabel:
          sub.section_label || sub.semester || rawSecKey.replace(/_/g, ' '),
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