/**
 * ============================================================================
 * @file CourseSubjectSelector.jsx
 * @description Database-driven Course, Subject, and Year/Semester selector
 *              backed by `CurriculumContext`. Automatically resets dependent
 *              fields on course changes and syncs Year/Semester when a matching
 *              subject is picked.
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

  const courseSubjects = useMemo(() => {
    const list = getSubjectsForCourse?.(course);
    return Array.isArray(list) ? list : [];
  }, [getSubjectsForCourse, course]);

  const yearSemOptions = useMemo(() => {
    const list = getYearSemestersForCourse?.(course);
    return buildUniqueYearSemOptions(Array.isArray(list) ? list : []);
  }, [getYearSemestersForCourse, course]);

  const handleSubjectChange = (nextSubjectName) => {
    onSubjectChange?.(nextSubjectName);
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
      <div className="fr-field">
        <label htmlFor="db-course-select">Course {required ? '*' : ''}</label>
        <select
          id="db-course-select"
          value={course || ''}
          disabled={loading}
          onChange={(e) => {
            onCourseChange?.(e.target.value);
            onSubjectChange?.('');
            onYearSemesterChange?.('');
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
                value={subject || ''}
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
              value={subject || ''}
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

      {onYearSemesterChange && (
        <div className="fr-field">
          <label htmlFor="db-year-sem-select">Year &amp; Semester</label>
          <select
            id="db-year-sem-select"
            value={yearSemester || ''}
            disabled={loading}
            onChange={(e) => onYearSemesterChange(e.target.value)}
          >
            <option value="">-- Select Year &amp; Semester --</option>
            {yearSemOptions.map((opt, idx) => (
              <option key={`${opt.canonicalKey}-${idx}`} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}