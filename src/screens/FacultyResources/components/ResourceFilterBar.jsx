/**
 * ============================================================================
 * @file ResourceFilterBar.jsx
 * @description Single-row filter toolbar inside the Faculty Resources unified
 *              card (Scenario, Course, Year/Semester, Upload Status, Keyword
 *              Search, and contextual Reset Filters button).
 * ============================================================================
 */

import React from 'react';
import { getCourseCodeFromRecord } from '../../../context/CurriculumContext';

export default function ResourceFilterBar({
  courses = [],
  availableYearSemFilters = [],
  filterScenario,
  onFilterScenarioChange,
  filterCourse,
  onFilterCourseChange,
  filterYearSem,
  onFilterYearSemChange,
  filterUploadStatus,
  onFilterUploadStatusChange,
  searchKeyword,
  onSearchKeywordChange,
}) {
  const hasActiveFilters =
    filterScenario !== 'ALL' ||
    filterCourse !== 'ALL' ||
    filterYearSem !== 'ALL' ||
    filterUploadStatus !== 'ALL' ||
    String(searchKeyword || '').trim().length > 0;

  const handleResetFilters = () => {
    onFilterScenarioChange('ALL');
    onFilterCourseChange('ALL');
    onFilterYearSemChange('ALL');
    onFilterUploadStatusChange('ALL');
    onSearchKeywordChange('');
  };

  return (
    <div className="fr-toolbar-wrapper">
      <div className="fr-toolbar-heading-row">
        <p className="fr-section-sub">
          Click <strong>Upload</strong> or drag &amp; drop files onto any
          subject card, or open <strong>View Files</strong> to download or
          manage uploaded files.
        </p>

        <button
          type="button"
          className="fr-btn fr-btn-ghost fr-btn-xs"
          disabled={!hasActiveFilters}
          onClick={handleResetFilters}
          title="Reset all filters to default"
        >
          Reset Filters
        </button>
      </div>

      {/* Single-Row Filters */}
      <div className="fr-filter-grid">
        <select
          aria-label="Filter by Scenario"
          value={filterScenario}
          onChange={(e) => onFilterScenarioChange(e.target.value)}
        >
          <option value="ALL">All Resource Types</option>
          <option value="COURSE_SUBJECT">Course &amp; Subject Materials</option>
          <option value="MISCELLANEOUS">
            Miscellaneous &amp; General Files
          </option>
        </select>

        <select
          aria-label="Filter by Course"
          value={filterCourse}
          onChange={(e) => onFilterCourseChange(e.target.value)}
        >
          <option value="ALL">All Courses ({courses.length})</option>
          {courses.map((c, idx) => {
            const code = String(
              getCourseCodeFromRecord(c) || c.course_key || c.code || ''
            ).trim();
            if (!code) return null;
            return (
              <option key={`${code}_${idx}`} value={code}>
                {code} — {c.title || c.course_name || `${code} Subjects`}
              </option>
            );
          })}
        </select>

        <select
          aria-label="Filter by Year or Semester"
          value={filterYearSem}
          onChange={(e) => onFilterYearSemChange(e.target.value)}
          disabled={filterScenario === 'MISCELLANEOUS'}
        >
          <option value="ALL">All Years &amp; Semesters</option>
          {availableYearSemFilters.map((sec, idx) => (
            <option key={`${sec.value}_${idx}`} value={sec.value}>
              {sec.display}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Upload Status"
          value={filterUploadStatus}
          onChange={(e) => onFilterUploadStatusChange(e.target.value)}
        >
          <option value="ALL">All Upload Statuses</option>
          <option value="UPLOADED">Uploaded (Has Files)</option>
          <option value="PENDING">Pending Upload</option>
        </select>

        <input
          type="search"
          aria-label="Search subject, title, or filename"
          title="Search by subject name, document title, or filename"
          placeholder="Search subject, title, or filename..."
          value={searchKeyword}
          onChange={(e) => onSearchKeywordChange(e.target.value)}
        />
      </div>
    </div>
  );
}