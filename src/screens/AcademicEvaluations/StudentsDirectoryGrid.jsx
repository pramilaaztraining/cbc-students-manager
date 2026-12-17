/**
 * ============================================================================
 * @file src/screens/AcademicEvaluations/StudentsDirectoryGrid.jsx
 * @description High-clarity Students Directory Grid:
 *              - Unified Course pill tabs (All Courses, BTC first, B.Th, D.Th,
 *                M.Min / M.Div, M.Th) + independent Roll No, Student Name,
 *                Year & Semester (displayed for All Courses & Non-BTC; hidden
 *                for BTC), and District/Phone filters.
 *              - High-contrast column headings with separate District and
 *                Phone columns and zero inline CSS.
 * ============================================================================
 */

import React, { useState, useMemo } from 'react';
import {
  resolveStudentYearAndSem,
  buildAscendingCourseOptions,
  buildAscendingYearOptions,
  buildAscendingSemesterOptions,
  compareAscending,
  compareCoursesBtcFirst,
} from './academicEvaluationHelpers';
import './StudentsDirectoryGrid.css';

// Magnifying glass icon used across directory search inputs
function SearchIcon() {
  return (
    <svg
      className="ae-dir-search-svg"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M13.5 13.5L17 17"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function StudentsDirectoryGrid({
  students = [],
  catalogCourses = [],
  selectedStudentId = '',
  onSelectStudent,
}) {
  // Independent filter states for directory search and narrowing
  const [rollNoFilter, setRollNoFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [generalSearch, setGeneralSearch] = useState('');

  const isBtcSelected = /^btc$/i.test(String(courseFilter || '').trim());

  // Attach resolved Year and Semester metadata to each student entry
  const enrichedStudents = useMemo(
    () =>
      students.map((stu) => ({
        ...stu,
        ...resolveStudentYearAndSem(stu.raw || stu),
      })),
    [students]
  );

  // Build sorted filter lists for courses, years, and semesters
  const filterOptions = useMemo(() => {
    const courseSet = new Set(buildAscendingCourseOptions(catalogCourses));
    enrichedStudents.forEach((s) => {
      const c = String(s.course || s.raw?.course || '').trim();
      if (c && c !== '—') courseSet.add(c);
    });

    const courses = Array.from(courseSet).sort(compareCoursesBtcFirst);
    const years = buildAscendingYearOptions(enrichedStudents);
    const semesters = buildAscendingSemesterOptions(enrichedStudents);

    return { courses, years, semesters };
  }, [enrichedStudents, catalogCourses]);

  // Count students per course tab badge
  const courseCounts = useMemo(() => {
    const counts = { ALL: enrichedStudents.length };
    enrichedStudents.forEach((stu) => {
      const c = String(stu.course || stu.raw?.course || '').trim();
      if (c) counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }, [enrichedStudents]);

  // Reset Year and Semester filters when switching course tabs
  const handleCourseFilterChange = (nextCourse) => {
    setCourseFilter(nextCourse);
    setYearFilter('ALL');
    setSemesterFilter('ALL');
  };

  // Apply active filters and sort directory rows by roll number then name
  const filteredGridStudents = useMemo(() => {
    const rollQ = rollNoFilter.trim().toLowerCase();
    const nameQ = nameFilter.trim().toLowerCase();
    const generalQ = generalSearch.trim().toLowerCase();

    return enrichedStudents
      .filter((stu) => {
        const stuCourse = String(stu.course || stu.raw?.course || '').trim();

        if (courseFilter !== 'ALL' && stuCourse !== courseFilter) return false;
        if (!isBtcSelected) {
          if (yearFilter !== 'ALL' && stu.yearLabel !== yearFilter) return false;
          if (semesterFilter !== 'ALL' && stu.semLabel !== semesterFilter) {
            return false;
          }
        }
        if (
          rollQ &&
          !String(stu.rollNumber || '').toLowerCase().includes(rollQ)
        ) {
          return false;
        }
        if (
          nameQ &&
          !String(stu.fullName || '').toLowerCase().includes(nameQ)
        ) {
          return false;
        }
        if (!generalQ) return true;

        return (
          String(stu.rollNumber || '').toLowerCase().includes(generalQ) ||
          String(stu.fullName || '').toLowerCase().includes(generalQ) ||
          String(stu.courseAndBatch || '').toLowerCase().includes(generalQ) ||
          String(stu.yearLabel || '').toLowerCase().includes(generalQ) ||
          String(stu.semLabel || '').toLowerCase().includes(generalQ) ||
          String(stu.district || '').toLowerCase().includes(generalQ) ||
          String(stu.phone || '').toLowerCase().includes(generalQ)
        );
      })
      .sort((a, b) => {
        const rollDiff = compareAscending(a.rollNumber, b.rollNumber);
        if (rollDiff !== 0) return rollDiff;
        return compareAscending(a.fullName, b.fullName);
      });
  }, [
    enrichedStudents,
    rollNoFilter,
    nameFilter,
    courseFilter,
    isBtcSelected,
    yearFilter,
    semesterFilter,
    generalSearch,
  ]);

  const activeFilterCount = [
    rollNoFilter.trim() !== '',
    nameFilter.trim() !== '',
    courseFilter !== 'ALL',
    !isBtcSelected && yearFilter !== 'ALL',
    !isBtcSelected && semesterFilter !== 'ALL',
    generalSearch.trim() !== '',
  ].filter(Boolean).length;

  const handleResetFilters = () => {
    setRollNoFilter('');
    setNameFilter('');
    setCourseFilter('ALL');
    setYearFilter('ALL');
    setSemesterFilter('ALL');
    setGeneralSearch('');
  };

  return (
    <section
      className="ae-dir-card"
      aria-label="Students Academic Evaluation Directory"
    >
      {/* Directory Header, Course Tabs, and Filter Inputs */}
      <div className="ae-dir-header">
        <div className="ae-dir-header-top">
          <div className="ae-dir-heading-block">
            <div className="ae-dir-title-line">
              <h4>Students Directory</h4>
              <span className="ae-dir-total-pill">
                {filteredGridStudents.length}{' '}
                {filteredGridStudents.length === 1 ? 'Student' : 'Students'}
              </span>
            </div>
            <p className="ae-dir-subtitle">
              Select a student row below to open and record Academic Evaluations
              &amp; Morning Devotions.
            </p>
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              className="ae-dir-clear-btn"
              onClick={handleResetFilters}
            >
              Reset Filters ({activeFilterCount})
            </button>
          )}
        </div>

        <div
          className="ae-dir-course-tabs"
          role="tablist"
          aria-label="Filter by Course"
        >
          <button
            type="button"
            role="tab"
            aria-selected={courseFilter === 'ALL'}
            className={`ae-dir-course-tab ${
              courseFilter === 'ALL' ? 'is-active' : ''
            }`}
            onClick={() => handleCourseFilterChange('ALL')}
          >
            <span>All Courses</span>
            <span className="ae-dir-tab-count">{courseCounts.ALL || 0}</span>
          </button>

          {filterOptions.courses.map((courseName) => {
            const isActive = courseFilter === courseName;
            return (
              <button
                key={courseName}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`ae-dir-course-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => handleCourseFilterChange(courseName)}
              >
                <span>{courseName}</span>
                <span className="ae-dir-tab-count">
                  {courseCounts[courseName] || 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="ae-dir-filter-row">
          <div className="ae-dir-input-group">
            <label htmlFor="ae-dir-roll">Roll No</label>
            <div className="ae-dir-input-wrap">
              <SearchIcon />
              <input
                id="ae-dir-roll"
                type="search"
                className="ae-dir-control has-icon"
                placeholder="e.g. BTC-101"
                value={rollNoFilter}
                onChange={(e) => setRollNoFilter(e.target.value)}
              />
            </div>
          </div>

          <div className="ae-dir-input-group">
            <label htmlFor="ae-dir-name">Student Name</label>
            <div className="ae-dir-input-wrap">
              <SearchIcon />
              <input
                id="ae-dir-name"
                type="search"
                className="ae-dir-control has-icon"
                placeholder="Search student name"
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
              />
            </div>
          </div>

          {/* Year and Semester selectors apply to All Courses and non-BTC tracks */}
          {!isBtcSelected && (
            <>
              <div className="ae-dir-input-group ae-dir-select-group">
                <label htmlFor="ae-dir-year">Year</label>
                <select
                  id="ae-dir-year"
                  className="ae-dir-control"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                >
                  <option value="ALL">All Years</option>
                  {filterOptions.years.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ae-dir-input-group ae-dir-select-group">
                <label htmlFor="ae-dir-sem">Semester</label>
                <select
                  id="ae-dir-sem"
                  className="ae-dir-control"
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                >
                  <option value="ALL">All Semesters</option>
                  {filterOptions.semesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="ae-dir-input-group ae-dir-grow">
            <label htmlFor="ae-dir-location">District / Phone</label>
            <div className="ae-dir-input-wrap">
              <SearchIcon />
              <input
                id="ae-dir-location"
                type="search"
                className="ae-dir-control has-icon"
                placeholder="Search district or phone"
                value={generalSearch}
                onChange={(e) => setGeneralSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filtered Student Count Summary Bar */}
      <div className="ae-dir-records-bar">
        <span className="ae-dir-records-label">
          Student Records{' '}
          {courseFilter !== 'ALL' ? `— ${courseFilter}` : '— All Courses'}
        </span>
        <span className="ae-dir-records-hint">
          Showing {filteredGridStudents.length} of {enrichedStudents.length}{' '}
          registered students
        </span>
      </div>

      {/* Directory Table */}
      <div className="ae-dir-table-container">
        <table className="ae-dir-table">
          <thead>
            <tr>
              <th>Roll No</th>
              <th>Student Name</th>
              <th>Course &amp; Batch</th>
              <th>Year</th>
              <th>Semester</th>
              <th>District</th>
              <th>Phone</th>
              <th>Evaluation Progress</th>
              <th className="ae-dir-th-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredGridStudents.length === 0 ? (
              <tr>
                <td colSpan={9} className="ae-dir-empty-cell">
                  <div className="ae-dir-empty-state">
                    <p className="ae-dir-empty-title">
                      No students match the current filters
                    </p>
                    <p className="ae-dir-empty-desc">
                      Try clearing one or more filters or switching to All
                      Courses to view registered students.
                    </p>
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        className="ae-dir-empty-reset-btn"
                        onClick={handleResetFilters}
                      >
                        Show All Students
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredGridStudents.map((stu) => {
                const isSelected = String(stu.id) === String(selectedStudentId);
                return (
                  <tr
                    key={stu.id}
                    className={`ae-dir-row ${
                      isSelected ? 'is-selected' : ''
                    }`}
                    onClick={() => onSelectStudent?.(stu)}
                  >
                    <td>
                      <span className="ae-dir-roll-chip">{stu.rollNumber}</span>
                    </td>

                    <td>
                      <div className="ae-dir-student-name">{stu.fullName}</div>
                    </td>

                    <td>
                      <span className="ae-dir-course-text">
                        {stu.courseAndBatch}
                      </span>
                    </td>

                    <td>
                      {stu.isBtcStudent ? (
                        <span
                          className="ae-dir-na-dash"
                          title="Not applicable for BTC"
                        >
                          —
                        </span>
                      ) : (
                        <span className="ae-dir-year-badge">
                          {stu.yearLabel}
                        </span>
                      )}
                    </td>

                    <td>
                      {stu.isBtcStudent ? (
                        <span
                          className="ae-dir-na-dash"
                          title="Not applicable for BTC"
                        >
                          —
                        </span>
                      ) : (
                        <span className="ae-dir-sem-badge">{stu.semLabel}</span>
                      )}
                    </td>

                    <td>
                      <span className="ae-dir-district">
                        {stu.district || '—'}
                      </span>
                    </td>

                    <td>
                      <span className="ae-dir-phone">{stu.phone || '—'}</span>
                    </td>

                    <td>
                      <div className="ae-dir-progress-pills">
                        <span
                          className="ae-dir-metric-pill is-exams"
                          title="Exams Written"
                        >
                          Exams: {stu.examWrittenCount}
                        </span>
                        <span
                          className="ae-dir-metric-pill is-completed"
                          title="Completed Subjects"
                        >
                          Done: {stu.completedSubjectsCount}
                        </span>
                      </div>
                    </td>

                    <td className="ae-dir-td-right">
                      <button
                        type="button"
                        className={`ae-dir-action-btn ${
                          isSelected ? 'is-selected' : ''
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectStudent?.(stu);
                        }}
                      >
                        {isSelected ? '✓ Active' : 'Evaluate'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}