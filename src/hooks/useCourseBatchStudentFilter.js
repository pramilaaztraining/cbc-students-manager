/**
 * ============================================================================
 * @file src/hooks/useCourseBatchStudentFilter.js
 * @description Reusable Course -> Batch (BTC-only) -> Student filter hook.
 *              Loads courses strictly from PostgreSQL (`/api/curriculum` via
 *              `fetchDbCourses`) and live active/open BTC batches from
 *              PostgreSQL (`/api/batches` via `fetchDbBatches`), dynamically
 *              excluding closed/inactive batches and clearing batch filters
 *              for non-BTC courses.
 *
 * Updates in this revision:
 *  - Initialized `courseCatalog` as `[]` so courses load strictly from DB.
 *  - Updated `formatCourseOption()` to use `course_name` / `value` (never `title`).
 *  - Exposed both `courseOptions` (string names) and `courseCatalog` (`{ value, label }`).
 *  - Resets `selectedBatch` to `'ALL'` whenever `!showBatchDropdown` and
 *    passes `stu?.batch_status` into `matchesBatchFilter()`.
 *  - Guarded `students` as an array in `filteredStudents` and synced
 *    `selectedCourse` resets cleanly when `initialCourse` changes.
 * ============================================================================
 */

import { useState, useMemo, useEffect, useRef } from 'react';
import {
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
 * Normalizes a course catalog entry into `{ value, label }` backed strictly
 * by `course_name` / `code` (never `title`).
 *
 * @param {string|object} item - Course code string or catalog record.
 * @returns {{ value: string, label: string } | null}
 */
function formatCourseOption(item) {
  if (!item) return null;

  const rawValue =
    typeof item === 'string'
      ? item
      : item.course_name || item.code || item.course || item.track_key || '';

  const value = String(rawValue)
    .replace(/^(?:from\s*)?[-—–]+\s*/i, '')
    .replace(/\s*[-—–]?\s*subjects\s*$/i, '')
    .trim();

  if (!value || value.toUpperCase() === 'ALL') return null;

  return {
    value,
    label: value,
  };
}

/** Hook managing dependent Course -> Batch -> Student filtering. */
export function useCourseBatchStudentFilter({
  students = [],
  dbBtcBatches = [],
  initialCourse = 'ALL',
  includeBtc = true,
} = {}) {
  const [courseCatalog, setCourseCatalog] = useState([]);
  const [dbBatches, setDbBatches] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(initialCourse);
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const lastInitialCourseRef = useRef(initialCourse);

  useEffect(() => {
    if (lastInitialCourseRef.current !== initialCourse) {
      lastInitialCourseRef.current = initialCourse;
      setSelectedCourse(initialCourse);
      setSelectedBatch('ALL');
      setSelectedStudentId('');
    }
  }, [initialCourse]);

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

      setCourseCatalog(normalized);
    });

    fetchDbBatches().then(({ batches }) => {
      if (!active || !Array.isArray(batches)) return;
      setDbBatches(batches);
    });

    return () => {
      active = false;
    };
  }, [includeBtc]);

  const courseOptions = useMemo(
    () => courseCatalog.map((opt) => opt.value),
    [courseCatalog]
  );

  const showBatchDropdown = useMemo(
    () => isBtcCourse(selectedCourse),
    [selectedCourse]
  );

  useEffect(() => {
    setSelectedBatch((prev) => (prev !== 'ALL' ? 'ALL' : prev));
    setSelectedStudentId('');
  }, [selectedCourse]);

  useEffect(() => {
    if (!showBatchDropdown) {
      setSelectedBatch((prev) => (prev !== 'ALL' ? 'ALL' : prev));
    }
  }, [showBatchDropdown]);

  useEffect(() => {
    setSelectedStudentId('');
  }, [selectedBatch]);

  const batchOptions = useMemo(() => {
    if (!showBatchDropdown) return [];

    const safeStudents = Array.isArray(students) ? students : [];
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
    const activeBatches = extractBtcBatches(safeStudents, seedBatches).filter(
      (b) => {
        const key = String(b || '').trim().toLowerCase();
        if (hasDbRows) {
          return !closedSet.has(key);
        }
        return !isClosedHistoricalBatch(b);
      }
    );

    return ['ALL', ...activeBatches];
  }, [showBatchDropdown, students, dbBtcBatches, dbBatches]);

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

  const filteredStudents = useMemo(() => {
    const safeStudents = Array.isArray(students) ? students : [];
    return safeStudents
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