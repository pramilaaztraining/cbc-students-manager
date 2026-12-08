/**
 * ============================================================================
 * @file AdminStudentFilterBar.jsx
 * @description Reusable Admin filter bar providing cascading Course, Batch,
 *              and Roll No / Student Name selection (without raw DB IDs)
 *              across admin screens. Courses come from `CurriculumContext`;
 *              batches come from `batches` or are derived from `students`.
 * ============================================================================
 */

import React, { useMemo } from 'react';
import {
  useCurriculum,
  getCourseCodeFromRecord,
  getCourseLabel,
} from '../../context/CurriculumContext';
import StudentSearchSelect from './StudentSearchSelect';
import './AdminStudentFilterBar.css';

export default function AdminStudentFilterBar({
  students = [],
  batches = [],
  selectedCourse = 'ALL',
  onCourseChange,
  selectedBatch = 'ALL',
  onBatchChange,
  selectedStudentId = '',
  onStudentChange,
  includeAllCourses = true,
  includeAllBatches = true,
  allowAllStudents = false,
  inputId = 'admin-student-filter',
}) {
  const { courses, loading } = useCurriculum();

  const normalize = (val) => String(val || '').trim().toUpperCase();

  // Scope students to the selected course first so batch and student lists stay aligned
  const courseFilteredStudents = useMemo(() => {
    if (!selectedCourse || normalize(selectedCourse) === 'ALL') {
      return students;
    }
    const targetCourse = normalize(selectedCourse);
    return students.filter(
      (s) => normalize(s.course || s.course_code || s.program) === targetCourse
    );
  }, [students, selectedCourse]);

  // Use explicit `batches` when supplied; otherwise extract unique batches from course-filtered students
  const batchOptions = useMemo(() => {
    if (Array.isArray(batches) && batches.length > 0) {
      return batches;
    }
    const uniqueBatches = new Set();
    courseFilteredStudents.forEach((s) => {
      const b = String(s.batch || s.batch_name || s.batch_year || '').trim();
      if (b) uniqueBatches.add(b);
    });
    return Array.from(uniqueBatches).sort();
  }, [batches, courseFilteredStudents]);

  // Apply selected batch filter on top of course-filtered students
  const filteredStudents = useMemo(() => {
    if (!selectedBatch || normalize(selectedBatch) === 'ALL') {
      return courseFilteredStudents;
    }
    const targetBatch = normalize(selectedBatch);
    return courseFilteredStudents.filter(
      (s) => normalize(s.batch || s.batch_name || s.batch_year) === targetBatch
    );
  }, [courseFilteredStudents, selectedBatch]);

  // Reset downstream batch and student selections whenever the course changes
  const handleCourseSelect = (nextCourse) => {
    if (onCourseChange) onCourseChange(nextCourse);
    if (onBatchChange) onBatchChange('ALL');
    if (onStudentChange) onStudentChange(allowAllStudents ? 'ALL' : '');
  };

  // Reset student selection whenever the batch changes
  const handleBatchSelect = (nextBatch) => {
    if (onBatchChange) onBatchChange(nextBatch);
    if (onStudentChange) onStudentChange(allowAllStudents ? 'ALL' : '');
  };

  return (
    <div className="asfb-card">
      {/* Course selector populated from CurriculumContext */}
      <div className="asfb-field asfb-field--course">
        <label htmlFor={`${inputId}-course`} className="asfb-label">
          Course
        </label>
        <select
          id={`${inputId}-course`}
          className="asfb-select"
          value={selectedCourse}
          disabled={loading}
          onChange={(e) => handleCourseSelect(e.target.value)}
        >
          {includeAllCourses && <option value="ALL">All Courses</option>}
          {courses.map((c) => {
            const code = getCourseCodeFromRecord(c);
            return (
              <option key={c.id || code} value={code}>
                {c.label || getCourseLabel(c)}
              </option>
            );
          })}
        </select>
      </div>

      {/* Batch selector scoped to the active course */}
      <div className="asfb-field asfb-field--batch">
        <label htmlFor={`${inputId}-batch`} className="asfb-label">
          Batch
        </label>
        <select
          id={`${inputId}-batch`}
          className="asfb-select"
          value={selectedBatch}
          disabled={loading}
          onChange={(e) => handleBatchSelect(e.target.value)}
        >
          {includeAllBatches && <option value="ALL">All Batches</option>}
          {batchOptions.map((b) => {
            const value = typeof b === 'object' ? b.id || b.name : b;
            const label = typeof b === 'object' ? b.label || b.name : b;
            return (
              <option key={value} value={value}>
                {label}
              </option>
            );
          })}
        </select>
      </div>

      {/* Searchable student selector showing Roll No and Student Name without DB IDs */}
      <div className="asfb-field asfb-field--student">
        <StudentSearchSelect
          inputId={`${inputId}-student`}
          label={
            <span className="asfb-label">
              Select Student{' '}
              <span className="asfb-telugu">
                జాబితా నుండి విద్యార్థిని ఎంచుకోండి
              </span>
            </span>
          }
          placeholder="-- Choose student or search Roll No / name --"
          searchPlaceholder="Search by Roll No or student name..."
          students={filteredStudents}
          selectedStudentId={selectedStudentId}
          allowAllOption={allowAllStudents}
          onSelectStudent={(id) => {
            if (onStudentChange) onStudentChange(id);
          }}
        />
      </div>
    </div>
  );
}