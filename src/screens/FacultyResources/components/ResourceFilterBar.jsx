/**
 * ============================================================================
 * ResourceFilterBar — Streamlined Filter Controls for Study Materials & Files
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
  // Check whether any filter or search query is currently active
  const hasFiltersActive =
    filterScenario !== 'ALL' ||
    filterCourse !== 'ALL' ||
    filterYearSem !== 'ALL' ||
    filterUploadStatus !== 'ALL' ||
    searchKeyword.trim() !== '';

  // Reset all filters back to default values
  const resetAllFilters = () => {
    onFilterScenarioChange('ALL');
    onFilterCourseChange('ALL');
    onFilterYearSemChange('ALL');
    onFilterUploadStatusChange('ALL');
    onSearchKeywordChange('');
  };

  return (
    <div className="fr-toolbar-wrapper">
      <div className="fr-toolbar-heading-row">
        <div>
          <h3 className="fr-section-heading">
            Course Study Materials &amp; Miscellaneous Files
          </h3>
          <p className="fr-section-sub">
            Click <strong>Upload</strong> or drag &amp; drop a file onto any subject card,
            or open <strong>View Files</strong> to download or manage uploaded files.
          </p>
        </div>

        {hasFiltersActive && (
          <button
            type="button"
            className="fr-btn fr-btn-ghost fr-btn-xs"
            onClick={resetAllFilters}
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Single-Row Clean Filter Controls */}
      <div className="fr-filter-grid">
        <select
          value={filterScenario}
          onChange={(e) => onFilterScenarioChange(e.target.value)}
          aria-label="Filter by category type"
        >
          <option value="ALL">All Categories (Courses + Misc)</option>
          <option value="COURSE_SUBJECT">Course &amp; Subject Materials</option>
          <option value="MISCELLANEOUS">Miscellaneous / General</option>
        </select>

        <select
          value={filterCourse}
          onChange={(e) => onFilterCourseChange(e.target.value)}
          aria-label="Filter by course"
        >
          <option value="ALL">All Courses</option>
          {courses.map((c) => {
            const code = getCourseCodeFromRecord(c);
            return (
              <option key={code} value={code}>
                {code} — {c.title || code}
              </option>
            );
          })}
        </select>

        <select
          value={filterYearSem}
          onChange={(e) => onFilterYearSemChange(e.target.value)}
          aria-label="Filter by year or semester"
        >
          <option value="ALL">All Years &amp; Semesters</option>
          {availableYearSemFilters.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.display}
            </option>
          ))}
        </select>

        <select
          value={filterUploadStatus}
          onChange={(e) => onFilterUploadStatusChange(e.target.value)}
          aria-label="Filter by upload status"
        >
          <option value="ALL">All Statuses</option>
          <option value="UPLOADED">Uploaded Only</option>
          <option value="PENDING">Pending Upload</option>
        </select>

        <input
          type="search"
          placeholder="Search subject, title, or filename..."
          value={searchKeyword}
          onChange={(e) => onSearchKeywordChange(e.target.value)}
          aria-label="Search subject or file"
        />
      </div>
    </div>
  );
}