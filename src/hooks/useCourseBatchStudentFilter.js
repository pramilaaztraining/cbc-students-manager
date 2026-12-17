/**
 * ============================================================================
 * @file src/hooks/useCourseBatchStudentFilter.js
 * @description Reusable Course -> Batch (BTC-only) -> Student filter hook.
 *              Fetches individual courses from PostgreSQL (`/api/curriculum`)
 *              and live active/open BTC batches from PostgreSQL (`/api/batches`),
 *              dynamically excluding any batch marked closed/inactive in the DB
 *              and hiding/clearing batch selection for non-BTC courses.
 *
 * Updates in this revision:
 *  - Reset `selectedBatch` to `'ALL'` whenever `!showBatchDropdown` so
 *    non-BTC course selections never retain a stale batch filter.
 *  - Passed `stu?.batch_status` into `matchesBatchFilter` so closed/inactive
 *    batch statuses are respected during student filtering.
 * ============================================================================
 */

import { useState, useMemo, useEffect, useRef } from 'react';
import {
  STANDARD_COURSES,
  fetchDbCourses,
  fetchDbBatches,
  isBtcCourse,
  isUnassignedBatchValue,
  isClosedHistoricalBatch,
  matchesCourseFilter,
  matchesBatchFilter,
  extractBtcBatches,
} from '../utils/courseBatchUtils';
import { getStudentBasicDetails } from '../utils/studentIdentityUtils';

export function useCourseBatchStudentFilter({
  students = [],
  dbBtcBatches = [],
  initialCourse = 'ALL',
  includeBtc = true,
} = {}) {
  const [courseOptions, setCourseOptions] = useState(() =>
    includeBtc
      ? [...STANDARD_COURSES]
      : STANDARD_COURSES.filter((c) => !isBtcCourse(c))
  );
  const [dbBatches, setDbBatches] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(initialCourse);
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const lastInitialCourseRef = useRef(initialCourse);

  useEffect(() => {
    if (lastInitialCourseRef.current !== initialCourse) {
      lastInitialCourseRef.current = initialCourse;
      setSelectedCourse(initialCourse);
    }
  }, [initialCourse]);

  useEffect(() => {
    let active = true;

    fetchDbCourses({ includeBtc }).then(({ courseNames }) => {
      if (!active || !Array.isArray(courseNames) || courseNames.length === 0) {
        return;
      }
      setCourseOptions(courseNames);
    });

    fetchDbBatches().then(({ batches }) => {
      if (!active || !Array.isArray(batches)) return;
      setDbBatches(batches);
    });

    return () => {
      active = false;
    };
  }, [includeBtc]);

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

  const selectedStudent = useMemo(
    () =>
      filteredStudents.find(
        (s) => String(s.id) === String(selectedStudentId)
      )?.raw || null,
    [filteredStudents, selectedStudentId]
  );

  return {
    courseOptions,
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