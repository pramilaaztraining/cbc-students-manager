/**
 * ============================================================================
 * @file src/hooks/useCourseBatchStudentFilter.js
 * @description Reusable Course -> Batch (BTC-only) -> Student filter hook.
 *              Fetches individual courses from PostgreSQL (`/api/curriculum`)
 *              and live active/open BTC batches from PostgreSQL (`/api/batches`),
 *              dynamically excluding any batch marked `is_closed` in the DB.
 * ============================================================================
 */

import { useState, useMemo, useEffect } from 'react';
import {
  STANDARD_COURSES,
  fetchDbCourses,
  fetchDbBatches,
  isBtcCourse,
  matchesCourseFilter,
  matchesBatchFilter,
  extractBtcBatches,
} from '../utils/courseBatchUtils';
import { getStudentBasicDetails } from '../utils/studentIdentityUtils';

const isClosedHistoricalBatchFallback = (batchLabel) => {
  const match = String(batchLabel || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
};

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

  useEffect(() => {
    let active = true;

    fetchDbCourses({ includeBtc }).then(({ courseNames }) => {
      if (!active || !Array.isArray(courseNames) || courseNames.length === 0) return;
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
    if (!showBatchDropdown) {
      setSelectedBatch((prev) => (prev !== 'ALL' ? 'ALL' : prev));
    }
    setSelectedStudentId('');
  }, [selectedCourse, showBatchDropdown]);

  useEffect(() => {
    setSelectedStudentId('');
  }, [selectedBatch]);

  const batchOptions = useMemo(() => {
    if (!showBatchDropdown) return [];

    // Build lookup map of DB batch statuses so closed/inactive batches are excluded dynamically
    const hasDbRows = dbBatches.length > 0;
    const closedSet = new Set();
    const openDbNames = [];

    dbBatches.forEach((b) => {
      const name = String(b?.batch_name || b?.batch_code || '').trim();
      if (!name) return;
      const isClosedOrInactive =
        Boolean(b.is_closed) ||
        b.is_active === false ||
        String(b.status || '').toLowerCase() === 'closed';
      if (isClosedOrInactive) {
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
      return !isClosedHistoricalBatchFallback(b);
    });

    return ['ALL', ...activeBatches];
  }, [showBatchDropdown, students, dbBtcBatches, dbBatches]);

  const filteredStudents = useMemo(() => {
    return students
      .filter(
        (stu) =>
          matchesCourseFilter(stu.course, selectedCourse) &&
          matchesBatchFilter(stu.course, stu.batch, selectedBatch)
      )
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