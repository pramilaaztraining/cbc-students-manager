/**
 * ============================================================================
 * @file src/hooks/useCourseBatchStudentFilter.js
 * @description Reusable Course -> Batch (BTC-only) -> Student filter hook.
 *              Loads courses from PostgreSQL (`/api/curriculum` via
 *              `fetchDbCourses`, falling back to `STANDARD_COURSES` only if the
 *              DB catalog is empty or unreachable) and live active/open BTC
 *              batches from PostgreSQL (`/api/batches` via `fetchDbBatches`),
 *              dynamically excluding closed/inactive batches and clearing batch
 *              filters for non-BTC courses.
 *
 * Updates in this revision:
 *  - Added `formatCourseOption()` to strip leading placeholder dashes/prefixes
 *    (e.g. "from --" or "--") and collapse duplicate `CODE — CODE` or
 *    `CODE — CODE (Title)` strings for clean dropdown rendering.
 *  - Exposed both `courseOptions` (string codes for backward compatibility)
 *    and `courseCatalog` (`{ value, label }` entries for UI selects).
 *  - Resets `selectedBatch` to `'ALL'` whenever `!showBatchDropdown` and
 *    passes `stu?.batch_status` into `matchesBatchFilter()`.
 * ============================================================================
 */

import { useState, useMemo, useEffect, useRef } from 'react';
import {
  STANDARD_COURSES,
  fetchDbCourses,
  fetchDbBatches,
  normalizeCourseKey,
  isBtcCourse,
  isUnassignedBatchValue,
  isClosedHistoricalBatch,
  matchesCourseFilter,
  matchesBatchFilter,
  extractBtcBatches,
} from '../utils/courseBatchUtils';
import { getStudentBasicDetails } from '../utils/studentIdentityUtils';

/**
 * Strips leading dashes/placeholders and collapses redundant em-dash pairs
 * (such as `D.Th — D.Th` or `BTC — BTC (Bible Training Course)`) into a
 * single normalized `{ value, label }` option.
 *
 * @param {string|object} item - Course code string or catalog record.
 * @returns {{ value: string, label: string } | null}
 */
function formatCourseOption(item) {
  if (!item) return null;

  const rawValue =
    typeof item === 'string'
      ? item
      : item.code || item.course_name || item.course || item.track_key || '';

  // Remove any accidental leading "from --" or dash-only prefix
  const value = String(rawValue)
    .replace(/^(?:from\s*)?[-—–]+\s*/i, '')
    .trim();

  if (!value || value.toUpperCase() === 'ALL') return null;

  const rawLabel =
    typeof item === 'object'
      ? item.label || item.title || value
      : value;

  const cleanedLabel = String(rawLabel)
    .replace(/^(?:from\s*)?[-—–]+\s*/i, '')
    .replace(/\s*[-—–]?\s*subjects\s*$/i, '')
    .trim();

  // Collapse duplicate "CODE — CODE" or "CODE — CODE (Full Name)" labels
  const pairMatch = cleanedLabel.match(/^([A-Za-z0-9./\s]+?)\s*[—–-]\s*(.+)$/);
  if (pairMatch) {
    const [, left, right] = pairMatch;
    if (normalizeCourseKey(left) === normalizeCourseKey(value)) {
      const rightClean = right.trim();
      return {
        value,
        label:
          normalizeCourseKey(rightClean) === normalizeCourseKey(value)
            ? value
            : rightClean,
      };
    }
  }

  return {
    value,
    label: cleanedLabel || value,
  };
}

export function useCourseBatchStudentFilter({
  students = [],
  dbBtcBatches = [],
  initialCourse = 'ALL',
  includeBtc = true,
} = {}) {
  // Initial catalog uses STANDARD_COURSES until DB courses resolve
  const [courseCatalog, setCourseCatalog] = useState(() => {
    const fallbackNames = includeBtc
      ? [...STANDARD_COURSES]
      : STANDARD_COURSES.filter((c) => !isBtcCourse(c));
    return fallbackNames
      .map(formatCourseOption)
      .filter(Boolean);
  });
  const [dbBatches, setDbBatches] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(initialCourse);
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const lastInitialCourseRef = useRef(initialCourse);

  // Sync initialCourse prop updates when parent switches default scope
  useEffect(() => {
    if (lastInitialCourseRef.current !== initialCourse) {
      lastInitialCourseRef.current = initialCourse;
      setSelectedCourse(initialCourse);
    }
  }, [initialCourse]);

  // Fetch DB-backed courses and active batches once per `includeBtc` setting
  useEffect(() => {
    let active = true;

    fetchDbCourses({ includeBtc }).then(({ courseObjects, courseNames }) => {
      if (!active) return;

      const sourceList =
        Array.isArray(courseObjects) && courseObjects.length > 0
          ? courseObjects
          : Array.isArray(courseNames)
            ? courseNames
            : [];

      const seen = new Set();
      const normalized = [];
      sourceList.forEach((entry) => {
        const opt = formatCourseOption(entry);
        if (!opt) return;
        const key = normalizeCourseKey(opt.value);
        if (!key || seen.has(key)) return;
        seen.add(key);
        normalized.push(opt);
      });

      if (normalized.length > 0) {
        setCourseCatalog(normalized);
      }
    });

    fetchDbBatches().then(({ batches }) => {
      if (!active || !Array.isArray(batches)) return;
      setDbBatches(batches);
    });

    return () => {
      active = false;
    };
  }, [includeBtc]);

  // Keep string array export for existing consumers expecting course codes
  const courseOptions = useMemo(
    () => courseCatalog.map((opt) => opt.value),
    [courseCatalog]
  );

  // Batch dropdown is only active for batch-enabled courses (BTC by default)
  const showBatchDropdown = useMemo(
    () => isBtcCourse(selectedCourse),
    [selectedCourse]
  );

  // Reset downstream batch and student selections when course changes
  useEffect(() => {
    setSelectedBatch((prev) => (prev !== 'ALL' ? 'ALL' : prev));
    setSelectedStudentId('');
  }, [selectedCourse]);

  // Guard against stale batch filters on non-BTC courses
  useEffect(() => {
    if (!showBatchDropdown) {
      setSelectedBatch((prev) => (prev !== 'ALL' ? 'ALL' : prev));
    }
  }, [showBatchDropdown]);

  // Clear selected student when batch filter changes
  useEffect(() => {
    setSelectedStudentId('');
  }, [selectedBatch]);

  // Build deduplicated open BTC batch options from DB rows with student fallback
  const batchOptions = useMemo(() => {
    if (!showBatchDropdown) return [];

    const hasDbRows = dbBatches.length > 0;
    const closedSet = new Set();
    const openDbNames = [];

    dbBatches.forEach((b) => {
      const name = String(
        b?.batch_name || b?.batch || b?.batch_code || ''
      ).trim();
      if (!name || isUnassignedBatchValue(name)) return;
      if (isClosedHistoricalBatch(b, name)) {
        closedSet.add(name.toLowerCase());
      } else {
        openDbNames.push(name);
      }
    });

    const seedBatches = openDbNames.length > 0 ? openDbNames : dbBtcBatches;
    const activeBatches = extractBtcBatches(students, seedBatches).filter((b) => {
      const key = String(b || '').trim().toLowerCase();
      if (hasDbRows) {
        return !closedSet.has(key);
      }
      return !isClosedHistoricalBatch(b);
    });

    return ['ALL', ...activeBatches];
  }, [showBatchDropdown, students, dbBtcBatches, dbBatches]);

  // Clear selectedBatch if it is no longer present in active batchOptions
  useEffect(() => {
    if (!showBatchDropdown) return;
    if (
      selectedBatch !== 'ALL' &&
      !batchOptions.some(
        (opt) => String(opt).toLowerCase() === String(selectedBatch).toLowerCase()
      )
    ) {
      setSelectedBatch('ALL');
    }
  }, [showBatchDropdown, batchOptions, selectedBatch]);

  // Filter students by selected course and BTC batch, then attach display identity
  const filteredStudents = useMemo(() => {
    return students
      .filter((stu) => {
        const stuBatch =
          stu?.batch || stu?.batch_name || stu?.batch_code || '';
        const batchStatus = stu?.batch_status || '';
        return (
          matchesCourseFilter(stu?.course, selectedCourse) &&
          matchesBatchFilter(
            stu?.course,
            stuBatch,
            selectedBatch,
            batchStatus
          )
        );
      })
      .map((stu) => ({
        raw: stu,
        ...getStudentBasicDetails(stu),
      }));
  }, [students, selectedCourse, selectedBatch]);

  // Resolve full raw student record for the currently selected student ID
  const selectedStudent = useMemo(
    () =>
      filteredStudents.find(
        (s) => String(s.id) === String(selectedStudentId)
      )?.raw || null,
    [filteredStudents, selectedStudentId]
  );

  return {
    courseOptions,
    courseCatalog,
    selectedCourse,
    setSelectedCourse,
    showBatchDropdown,
    batchOptions,
    selectedBatch,
    setSelectedBatch,
    filteredStudents,
    selectedStudentId,
    setSelectedStudentId,
    selectedStudent,
  };
}