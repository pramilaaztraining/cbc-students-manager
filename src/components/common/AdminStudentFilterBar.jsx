/**
 * ============================================================================
 * @file AdminStudentFilterBar.jsx
 * @description Reusable Admin filter bar providing cascading Course, active
 *              BTC Batch, and Roll No / Student Name selection (without raw DB
 *              IDs). Courses come from `CurriculumContext` with trailing
 *              "Subjects" suffixes normalized; batches come from `batches` or
 *              are derived from BTC student records.
 * ============================================================================
 */

import React, { useMemo, useEffect } from 'react';
import {
  useCurriculum,
  getCourseCodeFromRecord,
  getCourseLabel,
  doesCourseMatch,
} from '../../context/CurriculumContext';
import {
  isBtcCourse,
  isUnassignedBatchValue,
  isClosedHistoricalBatch,
  matchesBatchFilter,
} from '../../utils/courseBatchUtils';
import StudentSearchSelect from './StudentSearchSelect';
import './AdminStudentFilterBar.css';

// Strip trailing "Subjects" wording so course dropdowns show program names
function sanitizeCourseOptionLabel(rawLabel, code) {
  const cleanLabel = String(rawLabel || code || '')
    .replace(/\s*[-—–]?\s*subjects\s*$/i, '')
    .trim();
  return cleanLabel || String(code || '').trim();
}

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

  // Deduplicate course options by normalized code so combined tracks never produce duplicate keys
  const courseOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    (Array.isArray(courses) ? courses : []).forEach((c, idx) => {
      const code = getCourseCodeFromRecord(c);
      const rawLabel = c.label || getCourseLabel(c);
      const normKey = normalize(code || rawLabel);
      if (!normKey || seen.has(normKey)) return;
      seen.add(normKey);
      list.push({
        key: `course-${normKey}-${c.id ?? idx}`,
        value: code,
        label: sanitizeCourseOptionLabel(rawLabel, code),
      });
    });
    return list;
  }, [courses]);

  const showBatchDropdown = useMemo(
    () => isBtcCourse(selectedCourse),
    [selectedCourse]
  );

  // Scope students to the selected course first so batch and student lists stay aligned
  const courseFilteredStudents = useMemo(() => {
    if (!selectedCourse || normalize(selectedCourse) === 'ALL') {
      return students;
    }
    return students.filter((s) => {
      const studentCourse = s.course || s.course_code || s.program || '';
      return (
        normalize(studentCourse) === normalize(selectedCourse) ||
        doesCourseMatch(studentCourse, selectedCourse)
      );
    });
  }, [students, selectedCourse]);

  // Use active non-closed batches when supplied; otherwise extract unique active batches from BTC students
  const batchOptions = useMemo(() => {
    if (!showBatchDropdown) return [];

    const seen = new Map();
    const registerBatch = (val, labelOverride = '', statusOverride = '') => {
      const cleanVal = String(val ?? '').trim();
      if (
        !cleanVal ||
        normalize(cleanVal) === 'ALL' ||
        isUnassignedBatchValue(cleanVal) ||
        isClosedHistoricalBatch(cleanVal, statusOverride)
      ) {
        return;
      }
      const key = cleanVal.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, {
          value: cleanVal,
          label: String(labelOverride || cleanVal).trim() || cleanVal,
        });
      }
    };

    if (Array.isArray(batches) && batches.length > 0) {
      batches.forEach((b) => {
        if (typeof b === 'object' && b !== null) {
          const val = b.batch_name || b.name || b.batch || b.id;
          const label = b.label || b.batch_name || b.name || b.id;
          const status =
            b.status ||
            b.batch_status ||
            (b.is_closed === true || b.is_active === false ? 'closed' : '');
          registerBatch(val, label, status);
        } else {
          registerBatch(b);
        }
      });
    } else {
      courseFilteredStudents.forEach((s) => {
        const courseVal = s.course || s.course_code || s.program || '';
        if (!isBtcCourse(courseVal)) return;
        const b = String(
          s.batch || s.batch_name || s.batch_code || s.batch_year || ''
        ).trim();
        registerBatch(b, b, s.batch_status || '');
      });
    }

    return Array.from(seen.values()).sort((a, b) =>
      a.label.localeCompare(b.label, undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
  }, [showBatchDropdown, batches, courseFilteredStudents]);

  // Reset stale batch filters whenever the active batch list no longer contains selectedBatch
  useEffect(() => {
    if (!showBatchDropdown) return;
    if (
      selectedBatch &&
      normalize(selectedBatch) !== 'ALL' &&
      !batchOptions.some(
        (opt) => opt.value.toLowerCase() === String(selectedBatch).trim().toLowerCase()
      )
    ) {
      onBatchChange?.('ALL');
    }
  }, [showBatchDropdown, batchOptions, selectedBatch, onBatchChange]);

  // Apply selected batch filter on top of course-filtered students
  const filteredStudents = useMemo(() => {
    return courseFilteredStudents.filter((s) => {
      const courseVal = s.course || s.course_code || s.program || '';
      const batchVal =
        s.batch || s.batch_name || s.batch_code || s.batch_year || '';
      return matchesBatchFilter(courseVal, batchVal, selectedBatch);
    });
  }, [courseFilteredStudents, selectedBatch]);

  // Reset downstream batch and student selections whenever the course changes
  const handleCourseSelect = (nextCourse) => {
    onCourseChange?.(nextCourse);
    onBatchChange?.('ALL');
    onStudentChange?.(allowAllStudents ? 'ALL' : '');
  };

  // Reset student selection whenever the batch changes
  const handleBatchSelect = (nextBatch) => {
    onBatchChange?.(nextBatch);
    onStudentChange?.(allowAllStudents ? 'ALL' : '');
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
          {courseOptions.map((opt) => (
            <option key={opt.key} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Batch selector scoped to active BTC batches */}
      {showBatchDropdown && (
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
            {batchOptions.map((opt, idx) => (
              <option key={`batch-${opt.value}-${idx}`} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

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
            onStudentChange?.(id);
          }}
        />
      </div>
    </div>
  );
}