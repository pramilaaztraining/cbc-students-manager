/**
 * ============================================================================
 * CourseSubjectSelector — Reusable Database-Driven Dropdown Component
 * ============================================================================
 * Renders synchronized Course, Subject, and Year/Semester form fields populated
 * dynamically from `CurriculumContext` with zero hardcoded values.
 * ============================================================================
 */

import React, { useMemo } from 'react';
import {
  useCurriculum,
  formatYearSemesterLabel,
  getCourseCodeFromRecord,
  getCourseLabel,
} from '../../context/CurriculumContext';
import { buildUniqueYearSemOptions } from '../../utils/yearSemHelper';

export default function CourseSubjectSelector({
  course,
  onCourseChange,
  subject,
  onSubjectChange,
  yearSemester,
  onYearSemesterChange,
  includeAllCourses = false,
  required = true,
  allowCustomSubject = false,
}) {
  const {
    courses,
    loading,
    getSubjectsForCourse,
    getYearSemestersForCourse,
  } = useCurriculum();

  const courseOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    (Array.isArray(courses) ? courses : []).forEach((c, idx) => {
      const code = getCourseCodeFromRecord(c);
      const label = c.label || getCourseLabel(c);
      const normKey = String(code || label).trim().toUpperCase();
      if (!normKey || seen.has(normKey)) return;
      seen.add(normKey);
      list.push({
        key: `course-${normKey}-${c.id ?? idx}`,
        value: code,
        label,
      });
    });
    return list;
  }, [courses]);

  // Subjects filtered dynamically for the currently selected course
  const courseSubjects = useMemo(
    () => getSubjectsForCourse(course),
    [getSubjectsForCourse, course]
  );

  // Deduplicated Year & Semester options for the currently selected course
  const yearSemOptions = useMemo(
    () => buildUniqueYearSemOptions(getYearSemestersForCourse(course)),
    [getYearSemestersForCourse, course]
  );

  // Updates subject selection and auto-syncs the matching Year & Semester dropdown
  const handleSubjectChange = (nextSubjectName) => {
    if (onSubjectChange) onSubjectChange(nextSubjectName);
    if (onYearSemesterChange) {
      const matched = courseSubjects.find(
        (s) =>
          String(s.subject_name || '')
            .trim()
            .toLowerCase() === String(nextSubjectName || '').trim().toLowerCase()
      );
      if (matched) {
        onYearSemesterChange(formatYearSemesterLabel(matched));
      }
    }
  };

  return (
    <>
      {/* Course Dropdown */}
      <div className="fr-field">
        <label htmlFor="db-course-select">Course {required ? '*' : ''}</label>
        <select
          id="db-course-select"
          value={course}
          disabled={loading}
          onChange={(e) => {
            onCourseChange(e.target.value);
            if (onSubjectChange) onSubjectChange('');
            if (onYearSemesterChange) onYearSemesterChange('');
          }}
          required={required}
        >
          {includeAllCourses && <option value="ALL">All Courses</option>}
          {courseOptions.map((opt) => (
            <option key={opt.key} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Subject Dropdown / Datalist */}
      {onSubjectChange && (
        <div className="fr-field">
          <label htmlFor="db-subject-select">
            Subject ({course || 'Select Course'}) {required ? '*' : ''}
          </label>
          {allowCustomSubject ? (
            <>
              <input
                id="db-subject-select"
                list="db-subjects-datalist"
                placeholder={
                  loading
                    ? 'Loading subjects...'
                    : `Select or type ${course} subject`
                }
                value={subject}
                disabled={loading || !course || course === 'ALL'}
                onChange={(e) => handleSubjectChange(e.target.value)}
                required={required}
              />
              <datalist id="db-subjects-datalist">
                {courseSubjects.map((sub, idx) => (
                  <option
                    key={
                      sub.subject_key ||
                      `${sub.track_key || course}-${sub.id ?? idx}`
                    }
                    value={sub.subject_name}
                  />
                ))}
              </datalist>
            </>
          ) : (
            <select
              id="db-subject-select"
              value={subject}
              disabled={loading || !course || course === 'ALL'}
              onChange={(e) => handleSubjectChange(e.target.value)}
              required={required}
            >
              <option value="">
                {loading
                  ? 'Loading subjects...'
                  : `-- Select ${course} Subject --`}
              </option>
              {courseSubjects.map((sub, idx) => (
                <option
                  key={
                    sub.subject_key ||
                    `${sub.track_key || course}-${sub.id ?? idx}`
                  }
                  value={sub.subject_name}
                >
                  {sub.subject_name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Year & Semester Dropdown */}
      {onYearSemesterChange && (
        <div className="fr-field">
          <label htmlFor="db-year-sem-select">Year &amp; Semester</label>
          <select
            id="db-year-sem-select"
            value={yearSemester}
            disabled={loading}
            onChange={(e) => onYearSemesterChange(e.target.value)}
          >
            <option value="">-- Select Year &amp; Semester --</option>
            {yearSemOptions.map((opt) => (
              <option key={opt.canonicalKey} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}