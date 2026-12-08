/**
 * @file src/utils/courseFilters.js
 * @description Shared Course Filter & Normalization Utilities across all screens.
 */

import { isBtcCourse, normalizeCourseKey } from './courseBatchUtils';

export { normalizeCourseKey };

export const ALL_STANDARD_COURSES = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
export const FEE_APPLICABLE_COURSES = ['D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];

export const isTuitionFreeCourse = (course) => isBtcCourse(course);

export const buildCourseOptions = (students = [], { includeBtc = true } = {}) => {
  const baseList = includeBtc ? ALL_STANDARD_COURSES : FEE_APPLICABLE_COURSES;
  const map = new Map();

  baseList.forEach((course) => {
    map.set(normalizeCourseKey(course), course);
  });

  students.forEach((stu) => {
    const courseName = String(stu?.course || '').trim();
    const key = normalizeCourseKey(courseName);
    if (!key) return;
    if (!includeBtc && isTuitionFreeCourse(courseName)) return;
    if (!map.has(key)) {
      map.set(key, courseName);
    }
  });

  return Array.from(map.values());
};

export const matchesSelectedCourse = (studentCourse, selectedCourse) => {
  if (!selectedCourse || selectedCourse === 'ALL') return true;
  return normalizeCourseKey(studentCourse) === normalizeCourseKey(selectedCourse);
};