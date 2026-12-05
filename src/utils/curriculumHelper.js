/**
 * ============================================================================
 * Shared Curriculum Helper — Single Source of Truth for Courses & Subjects
 * ============================================================================
 */

import { apiFetch } from './api';

export const normalizeCourseKey = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');

export const getCourseCode = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return String(
    item.course_name || item.code || item.course_code || item.track_key || ''
  ).trim();
};

export const getCourseLabel = (courseObj) => {
  const code = getCourseCode(courseObj);
  if (!code) return '';
  const title = String(courseObj.title || '').trim();
  return title && title.toLowerCase() !== code.toLowerCase()
    ? `${code} — ${title}`
    : code;
};

export const formatYearSemester = (row) => {
  if (!row) return 'General / All Semesters';
  return String(
    row.semester || row.section_label || row.year_semester || 'General / All Semesters'
  ).trim();
};

export const doesCourseMatch = (courseObj, targetValue) => {
  const target = normalizeCourseKey(targetValue);
  if (!target || target === 'all') return true;

  const candidates = [
    courseObj.track_key,
    courseObj.course_name,
    courseObj.code,
    ...(Array.isArray(courseObj.course_aliases) ? courseObj.course_aliases : []),
    ...(Array.isArray(courseObj.aliases) ? courseObj.aliases : []),
  ]
    .filter(Boolean)
    .map(normalizeCourseKey);

  if (candidates.includes(target)) return true;

  return candidates.some((c) =>
    c
      .split(/[&,/]/)
      .map((part) => part.trim())
      .includes(target)
  );
};

export const fetchNormalizedCurriculum = async (fetcher = apiFetch) => {
  const res = await fetcher('/api/curriculum/catalog');
  if (!res.ok) {
    throw new Error(`Failed to fetch curriculum (${res.status})`);
  }
  const data = await res.json();

  const courses = (Array.isArray(data.courses) ? data.courses : []).map((c) => {
    const code = getCourseCode(c);
    return {
      ...c,
      code,
      label: getCourseLabel({ ...c, code }),
    };
  });

  const sections = Array.isArray(data.sections) ? data.sections : [];
  const subjects = Array.isArray(data.subjects) ? data.subjects : [];

  return { courses, sections, subjects };
};

export const filterSubjectsByCourse = (subjects = [], courses = [], courseValue = 'ALL') => {
  if (!courseValue || String(courseValue).trim().toUpperCase() === 'ALL') {
    return subjects;
  }

  const matchedCourses = courses.filter((c) => doesCourseMatch(c, courseValue));
  if (matchedCourses.length > 0) {
    const trackKeys = new Set(matchedCourses.map((c) => normalizeCourseKey(c.track_key)));
    return subjects.filter((s) => trackKeys.has(normalizeCourseKey(s.track_key)));
  }

  const target = normalizeCourseKey(courseValue);
  return subjects.filter(
    (s) =>
      normalizeCourseKey(s.track_key) === target ||
      normalizeCourseKey(s.course_code) === target
  );
};

export const filterSectionsByCourse = (sections = [], courses = [], courseValue = '') => {
  if (!courseValue) return [];

  const matchedCourses = courses.filter((c) => doesCourseMatch(c, courseValue));
  if (matchedCourses.length > 0) {
    const trackKeys = new Set(matchedCourses.map((c) => normalizeCourseKey(c.track_key)));
    return sections.filter((sec) => trackKeys.has(normalizeCourseKey(sec.track_key)));
  }

  const target = normalizeCourseKey(courseValue);
  return sections.filter(
    (sec) =>
      normalizeCourseKey(sec.track_key) === target ||
      normalizeCourseKey(sec.course_code) === target
  );
};

export const groupSubjectsBySemester = (subjects = [], courses = [], courseValue = 'ALL') => {
  const filtered = filterSubjectsByCourse(subjects, courses, courseValue);
  return filtered.reduce((acc, sub) => {
    const key = formatYearSemester(sub);
    if (!acc[key]) acc[key] = [];
    acc[key].push(sub);
    return acc;
  }, {});
};

/**
 * Returns structured Year & Semester sections (`course_sections`) with their
 * matching `course_subjects` joined by `(track_key, section_key)`.
 */
export const buildStructuredSectionsForCourse = (
  sections = [],
  subjects = [],
  courses = [],
  courseValue = ''
) => {
  const courseSections = filterSectionsByCourse(sections, courses, courseValue);
  const courseSubjects = filterSubjectsByCourse(subjects, courses, courseValue);

  if (courseSections.length > 0) {
    return courseSections.map((sec) => {
      const secKey = normalizeCourseKey(sec.section_key || sec.section_code);
      const trackKey = normalizeCourseKey(sec.track_key);
      const matchedSubjects = courseSubjects.filter(
        (sub) =>
          normalizeCourseKey(sub.track_key) === trackKey &&
          normalizeCourseKey(sub.section_key || sub.section_code) === secKey
      );
      return {
        ...sec,
        subjects: matchedSubjects,
      };
    });
  }

  // Fallback if a course has subjects without `course_sections` rows
  const grouped = groupSubjectsBySemester(courseSubjects, courses, courseValue);
  return Object.entries(grouped).map(([label, subs], idx) => ({
    id: `fallback_${idx}`,
    section_key: `sem_${idx + 1}`,
    badge_code: `SEM-${idx + 1}`,
    label,
    telugu_label: '',
    subjects: subs,
  }));
};