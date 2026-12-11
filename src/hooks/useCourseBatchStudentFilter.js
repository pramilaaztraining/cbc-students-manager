/**
 * @file src/hooks/useCourseBatchStudentFilter.js
 * @description Reusable Course -> Batch (BTC-only) -> Student filter hook.
 *              Expands/filters out combined DB track names (`D.Th & B.Th`,
 *              `M.DIV & M.Th`) so only individual courses appear.
 */

import { useState, useMemo, useEffect } from 'react';
import {
  STANDARD_COURSES,
  fetchDbCourses,
  isBtcCourse,
  matchesCourseFilter,
  matchesBatchFilter,
  extractBtcBatches,
} from '../utils/courseBatchUtils';
import { getStudentBasicDetails } from '../utils/studentIdentityUtils';

const isCombinedTrackName = (courseName) => {
  const upper = String(courseName || '').trim().toUpperCase();
  return (
    upper.includes('&') ||
    upper === 'DTH_BTH' ||
    upper === 'MDIV_MTH'
  );
};

const isClosedHistoricalBatch = (batchLabel) => {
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
  const [selectedCourse, setSelectedCourse] = useState(initialCourse);
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  useEffect(() => {
    let active = true;
    fetchDbCourses({ includeBtc }).then(({ courseNames }) => {
      if (!active || !Array.isArray(courseNames)) return;
      const individualOnly = courseNames.filter(
        (name) => !isCombinedTrackName(name)
      );
      if (individualOnly.length > 0) {
        setCourseOptions(individualOnly);
      }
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
    if (!showBatchDropdown && selectedBatch !== 'ALL') {
      setSelectedBatch('ALL');
    }
    setSelectedStudentId('');
  }, [selectedCourse, showBatchDropdown]);

  useEffect(() => {
    setSelectedStudentId('');
  }, [selectedBatch]);

  const batchOptions = useMemo(() => {
    if (!showBatchDropdown) return [];
    const activeBatches = extractBtcBatches(students, dbBtcBatches).filter(
      (b) => !isClosedHistoricalBatch(b)
    );
    return ['ALL', ...activeBatches];
  }, [showBatchDropdown, students, dbBtcBatches]);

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