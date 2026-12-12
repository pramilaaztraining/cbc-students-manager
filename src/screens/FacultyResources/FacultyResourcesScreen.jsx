/**
 * ============================================================================
 * @file FacultyResourcesScreen.jsx
 * @description Course Study Materials & Miscellaneous File Hub:
 *              - Deduplicates courses by normalized course code AND merges
 *                duplicate year/semester sections (`Y1-S1`, `Y1-S2`, etc.)
 *                so section banners and subjects never repeat
 *              - Single-row filtering by scenario, course, year/semester,
 *                upload status, and keyword search (`ResourceFilterBar`)
 *              - 2-column subject/category strip cards (`ResourceCategoryCard`)
 *                with multi-file upload, drag-and-drop, bulk delete, and
 *                watermarked binary downloads
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  useCurriculum,
  normalizeCourseKey,
  formatYearSemesterLabel,
  getCourseCodeFromRecord,
} from '../../context/CurriculumContext';
import {
  MAX_FILE_SIZE_MB,
  ACCENT_CYCLE,
  MISC_CATEGORIES,
  normalizeSectionFilterKey,
  classifyDocumentScenario,
} from './utils/resourceShareUtils';
import { useFacultyResourceActions } from './hooks/useFacultyResourceActions';
import ResourceFilterBar from './components/ResourceFilterBar';
import ResourceCategoryCard from './components/ResourceCategoryCard';
import './FacultyResourcesScreen.css';

export default function FacultyResourcesScreen({
  rows = [],
  currentUser,
  authorizedApiFetch,
}) {
  const userRole = String(currentUser?.role || '').toLowerCase();
  const isFacultyAllowed = ['faculty', 'admin'].includes(userRole);

  const {
    courses,
    sections,
    loading: loadingCurriculum,
    getStructuredSectionsForCourse,
  } = useCurriculum();

  const {
    documents,
    loadingDocs,
    uploadingRowKey,
    deletingDocId,
    bulkDeleting,
    rowWarnings,
    statusBanner,
    uploadMultipleFilesForRow,
    deleteDocument,
    deleteMultipleDocuments,
  } = useFacultyResourceActions({
    isFacultyAllowed,
    initialStudents: rows,
    authorizedApiFetch,
  });

  // Track which subject or category card drawers are expanded
  const [expandedSubjectKeys, setExpandedSubjectKeys] = useState({});

  // Filter toolbar state
  const [filterScenario, setFilterScenario] = useState('ALL');
  const [filterCourse, setFilterCourse] = useState('ALL');
  const [filterYearSem, setFilterYearSem] = useState('ALL');
  const [filterUploadStatus, setFilterUploadStatus] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Deduplicate courses by normalized course code
  const uniqueCourses = useMemo(() => {
    const seen = new Set();
    return courses.filter((c) => {
      const code = getCourseCodeFromRecord(c);
      const norm = normalizeCourseKey(code);
      if (!norm || seen.has(norm)) return false;
      seen.add(norm);
      return true;
    });
  }, [courses]);

  // Derive deduplicated year/semester filter options for the selected course
  const availableYearSemFilters = useMemo(() => {
    const targetSections =
      !filterCourse || filterCourse === 'ALL'
        ? sections
        : getStructuredSectionsForCourse(filterCourse);

    const seen = new Map();
    targetSections.forEach((sec) => {
      const key = normalizeSectionFilterKey(
        sec.section_key || sec.badge_code || sec.label
      );
      if (!key || seen.has(key)) return;
      const badge = String(sec.badge_code || '').trim();
      const label = String(
        sec.label || sec.title || sec.section_key || ''
      ).trim();
      seen.set(key, {
        value: key,
        display:
          badge && badge.toLowerCase() !== label.toLowerCase()
            ? `${badge} — ${label}`
            : label,
      });
    });

    return Array.from(seen.values());
  }, [sections, filterCourse, getStructuredSectionsForCourse]);

  // Reset year/semester filter if it no longer applies after changing course
  useEffect(() => {
    if (filterYearSem === 'ALL') return;
    const stillValid = availableYearSemFilters.some(
      (opt) => opt.value === filterYearSem
    );
    if (!stillValid) setFilterYearSem('ALL');
  }, [availableYearSemFilters, filterYearSem]);

  // Build grouped course sections and subject rows with matched documents
  const courseGroupedSections = useMemo(() => {
    if (filterScenario === 'MISCELLANEOUS' || uniqueCourses.length === 0) {
      return [];
    }

    const targetCourses =
      !filterCourse || filterCourse === 'ALL'
        ? uniqueCourses
        : uniqueCourses.filter(
            (c) =>
              normalizeCourseKey(getCourseCodeFromRecord(c)) ===
              normalizeCourseKey(filterCourse)
          );

    const q = searchKeyword.trim().toLowerCase();

    return targetCourses
      .map((courseObj, courseIdx) => {
        const courseCode = getCourseCodeFromRecord(courseObj);
        const courseKey = normalizeCourseKey(courseCode);
        const uniqueCourseId = `${courseKey || 'course'}_${courseIdx}`;
        const allCourseSections = getStructuredSectionsForCourse(courseCode);

        const filteredSections =
          !filterYearSem || filterYearSem === 'ALL'
            ? allCourseSections
            : allCourseSections.filter((secRow) => {
                const secKeyNorm = normalizeSectionFilterKey(
                  secRow.section_key || secRow.badge_code || secRow.label
                );
                return secKeyNorm === filterYearSem;
              });

        // Merge duplicate section rows (e.g., two Y1-S1 rows) into a single group
        const mergedSectionMap = new Map();
        filteredSections.forEach((secRow, rawIdx) => {
          const normSecKey =
            normalizeSectionFilterKey(
              secRow.section_key || secRow.badge_code || secRow.label
            ) || `sec_${rawIdx}`;

          if (!mergedSectionMap.has(normSecKey)) {
            mergedSectionMap.set(normSecKey, {
              ...secRow,
              normSecKey,
              subjects: [...(secRow.subjects || [])],
            });
          } else {
            const existing = mergedSectionMap.get(normSecKey);
            existing.subjects.push(...(secRow.subjects || []));
            if (!existing.telugu_label && secRow.telugu_label) {
              existing.telugu_label = secRow.telugu_label;
            }
          }
        });

        const courseDocs = documents.filter((d) => {
          const info = classifyDocumentScenario(d);
          return (
            info.scenario === 'COURSE_SUBJECT' &&
            normalizeCourseKey(d.course) === courseKey
          );
        });

        const filterRow = (row) => {
          if (filterUploadStatus === 'UPLOADED' && row.docs.length === 0) {
            return false;
          }
          if (filterUploadStatus === 'PENDING' && row.docs.length > 0) {
            return false;
          }
          if (q) {
            const rowHay =
              `${row.subjectName} ${row.semesterShort}`.toLowerCase();
            const docsHay = row.docs
              .map(
                (d) =>
                  `${d.title} ${d.original_filename} ${d.description || ''}`
              )
              .join(' ')
              .toLowerCase();
            return rowHay.includes(q) || docsHay.includes(q);
          }
          return true;
        };

        const subGroups = Array.from(mergedSectionMap.values())
          .map((secRow, idx) => {
            const secCode =
              secRow.badge_code ||
              secRow.code ||
              secRow.section_key ||
              `SEC_${idx}`;
            const subGroupKey = `${uniqueCourseId}_${secRow.normSecKey}`;
            const seenSubjectNames = new Set();

            const rowsList = (secRow.subjects || [])
              .filter((sub) => {
                const norm = String(sub.subject_name || '')
                  .trim()
                  .toUpperCase();
                if (!norm || seenSubjectNames.has(norm)) return false;
                seenSubjectNames.add(norm);
                return true;
              })
              .map((sub) => {
                const rawName = String(sub.subject_name || '').trim();
                const fullYearSem = formatYearSemesterLabel(sub);
                const matchedDocs = courseDocs.filter((doc) => {
                  const info = classifyDocumentScenario(doc);
                  return (
                    String(info.subjectLabel || '')
                      .trim()
                      .toUpperCase() === rawName.toUpperCase()
                  );
                });

                return {
                  key: `${subGroupKey}_${rawName.toUpperCase()}`,
                  subjectName: rawName,
                  semesterShort: sub.semester || secRow.label || fullYearSem,
                  fullYearSem,
                  credits: sub.credit_hours ?? sub.credits ?? null,
                  docs: matchedDocs,
                };
              })
              .filter(filterRow);

            return {
              groupKey: subGroupKey,
              code: secCode,
              title: secRow.label || secRow.title || secRow.section_key,
              subtitle: secRow.telugu_label || secRow.subtitle || '',
              accentClass: ACCENT_CYCLE[idx % ACCENT_CYCLE.length],
              rows: rowsList,
            };
          })
          .filter((g) => g.rows.length > 0);

        const allRows = subGroups.flatMap((g) => g.rows);
        const uploadedSubjectsCount = allRows.filter(
          (r) => r.docs.length > 0
        ).length;

        return {
          courseKey: uniqueCourseId,
          course: courseCode,
          courseTitle: courseObj.title || `${courseCode} Subjects`,
          courseSubtitle: courseObj.subtitle || '',
          subGroups,
          totalSubjects: allRows.length,
          uploadedSubjectsCount,
        };
      })
      .filter((sec) => sec.subGroups.length > 0);
  }, [
    uniqueCourses,
    documents,
    filterScenario,
    filterCourse,
    filterYearSem,
    filterUploadStatus,
    searchKeyword,
    getStructuredSectionsForCourse,
  ]);

  // Build rows for miscellaneous and general administrative categories
  const miscCategoryRows = useMemo(() => {
    if (filterScenario === 'COURSE_SUBJECT' || filterYearSem !== 'ALL') {
      return [];
    }

    const q = searchKeyword.trim().toLowerCase();
    const miscDocs = documents.filter((d) => {
      const info = classifyDocumentScenario(d);
      if (info.scenario !== 'MISCELLANEOUS') return false;
      if (
        filterCourse &&
        filterCourse !== 'ALL' &&
        d.course !== 'ALL' &&
        normalizeCourseKey(d.course) !== normalizeCourseKey(filterCourse)
      ) {
        return false;
      }
      return true;
    });

    const rowMap = new Map();
    MISC_CATEGORIES.forEach((cat) => {
      rowMap.set(cat.key.toLowerCase(), {
        key: `MISC_${cat.code}`,
        categoryName: cat.key,
        code: cat.code,
        tag: cat.tag,
        docs: [],
      });
    });

    miscDocs.forEach((doc) => {
      const info = classifyDocumentScenario(doc);
      const catName = info.miscCategory || 'General / Uncategorized';
      const k = catName.toLowerCase();
      if (!rowMap.has(k)) {
        rowMap.set(k, {
          key: `MISC_${k}`,
          categoryName: catName,
          code: 'MISC',
          tag: 'General',
          docs: [],
        });
      }
      rowMap.get(k).docs.push(doc);
    });

    let list = Array.from(rowMap.values());

    if (filterUploadStatus === 'UPLOADED') {
      list = list.filter((r) => r.docs.length > 0);
    } else if (filterUploadStatus === 'PENDING') {
      list = list.filter((r) => r.docs.length === 0);
    }

    if (q) {
      list = list.filter((r) => {
        const rowHay = `${r.categoryName} ${r.code} ${r.tag}`.toLowerCase();
        const docsHay = r.docs
          .map(
            (d) =>
              `${d.title} ${d.original_filename} ${d.description || ''}`
          )
          .join(' ')
          .toLowerCase();
        return rowHay.includes(q) || docsHay.includes(q);
      });
    }

    return list;
  }, [
    documents,
    filterScenario,
    filterCourse,
    filterYearSem,
    filterUploadStatus,
    searchKeyword,
  ]);

  // Toggle expand/collapse drawer for a subject or category row
  const toggleRowExpand = (rowKey) => {
    setExpandedSubjectKeys((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }));
  };

  // Upload one or more files for a subject/category card and auto-expand its file list
  const handleCardFileUpload = (files, rowKey, targetMeta, inputEl) => {
    uploadMultipleFilesForRow(
      files,
      rowKey,
      targetMeta,
      (key) => setExpandedSubjectKeys((prev) => ({ ...prev, [key]: true })),
      inputEl
    );
  };

  if (!isFacultyAllowed) {
    return (
      <div className="screen-section fr-screen-container">
        <div className="fr-restricted-card">
          <h3>Faculty Access Only</h3>
          <p>
            This section is restricted to Faculty and Administrators for managing
            course study materials.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="screen-section fr-screen-container">
      {/* Top-Accented Unified Card matching Tabs 1–4 & 6 */}
      <div className="fr-unified-card">
        <div className="fr-unified-card-header">
          <div className="fr-unified-header-left">
            <h2>Course Study Materials &amp; Miscellaneous Files</h2>
            <p className="subtitle">
              Courses, sections, and subjects are loaded live from PostgreSQL.
              Select or drop one or multiple files (max {MAX_FILE_SIZE_MB} MB
              each).
            </p>
          </div>
          <span className="fr-access-badge">
            ACCESS: {userRole.toUpperCase()}
          </span>
        </div>

        <div className="fr-unified-card-body">
          {statusBanner.text && (
            <div
              className={`fr-status-banner ${
                statusBanner.type === 'error' ? 'is-error' : 'is-success'
              }`}
              role="status"
            >
              {statusBanner.text}
            </div>
          )}

          <ResourceFilterBar
            courses={uniqueCourses}
            availableYearSemFilters={availableYearSemFilters}
            filterScenario={filterScenario}
            onFilterScenarioChange={setFilterScenario}
            filterCourse={filterCourse}
            onFilterCourseChange={setFilterCourse}
            filterYearSem={filterYearSem}
            onFilterYearSemChange={setFilterYearSem}
            filterUploadStatus={filterUploadStatus}
            onFilterUploadStatusChange={setFilterUploadStatus}
            searchKeyword={searchKeyword}
            onSearchKeywordChange={setSearchKeyword}
          />
        </div>
      </div>

      {/* Bottom Course Sections & Miscellaneous Categories Stack */}
      <div className="fr-courses-wrapper-card">
        {loadingDocs || loadingCurriculum ? (
          <div className="fr-empty-box">
            Loading courses, subjects &amp; uploaded documents from database...
          </div>
        ) : (
          <div className="fr-cat-courses-stack">
            {courseGroupedSections.map((sec) => {
              const progressPct =
                sec.totalSubjects > 0
                  ? Math.round(
                      (sec.uploadedSubjectsCount / sec.totalSubjects) * 100
                    )
                  : 0;

              return (
                <div key={sec.courseKey} className="fr-cat-course-block">
                  <div className="fr-cat-course-header">
                    <div className="fr-cat-course-left">
                      <span className="fr-cat-dark-badge">{sec.course}</span>
                      <div>
                        <h4 className="fr-cat-course-title">
                          {sec.courseTitle}
                        </h4>
                        {sec.courseSubtitle && (
                          <p className="fr-cat-course-sub">
                            {sec.courseSubtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="fr-cat-course-right">
                      <span className="fr-cat-summary-pill">
                        <span>
                          {sec.uploadedSubjectsCount}/{sec.totalSubjects}{' '}
                          Subjects
                        </span>
                        <progress
                          className="fr-course-progress"
                          max="100"
                          value={progressPct}
                          aria-label={`${sec.course} study material completion ${progressPct}%`}
                        />
                      </span>
                    </div>
                  </div>

                  <div className="fr-cat-subgroups-stack">
                    {sec.subGroups.map((grp) => (
                      <div
                        key={grp.groupKey}
                        className={`fr-cat-subgroup-box ${grp.accentClass}`}
                      >
                        <div className="fr-cat-subgroup-header">
                          <div className="fr-cat-subgroup-title-line">
                            <span
                              className={`fr-cat-group-tag ${grp.accentClass}`}
                            >
                              {grp.code}
                            </span>
                            <strong className="fr-cat-group-name">
                              {grp.title}
                            </strong>
                            {grp.subtitle && (
                              <span className="fr-cat-group-telugu">
                                • {grp.subtitle}
                              </span>
                            )}
                          </div>

                          <div className="fr-cat-subgroup-actions">
                            <span className="fr-cat-group-count">
                              {grp.rows.length}{' '}
                              {grp.rows.length === 1 ? 'Subject' : 'Subjects'}
                            </span>
                          </div>
                        </div>

                        <div className="fr-cat-strips-list">
                          {grp.rows.map((row, rowIdx) => (
                            <ResourceCategoryCard
                              key={row.key}
                              rowKey={row.key}
                              rowIdx={rowIdx}
                              title={row.subjectName}
                              pillLabel={
                                row.credits ? `${row.credits} Credits` : ''
                              }
                              emptyStatusText="No files yet • Drop or upload"
                              docs={row.docs}
                              targetMeta={{
                                scenario: 'COURSE_SUBJECT',
                                targetCourse: sec.course,
                                targetSubject: row.subjectName,
                                targetSem: row.fullYearSem,
                              }}
                              isExpanded={Boolean(expandedSubjectKeys[row.key])}
                              onToggleExpand={toggleRowExpand}
                              uploadingRowKey={uploadingRowKey}
                              deletingDocId={deletingDocId}
                              bulkDeleting={bulkDeleting}
                              rowWarning={rowWarnings[row.key] || ''}
                              onFileUpload={handleCardFileUpload}
                              onDeleteDoc={deleteDocument}
                              onDeleteMultipleDocs={deleteMultipleDocuments}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {miscCategoryRows.length > 0 && (
              <div className="fr-cat-course-block">
                <div className="fr-cat-course-header">
                  <div className="fr-cat-course-left">
                    <span className="fr-cat-dark-badge is-misc">MISC</span>
                    <div>
                      <h4 className="fr-cat-course-title">
                        Miscellaneous &amp; General Files
                      </h4>
                      <p className="fr-cat-course-sub">
                        Timetables, Exam Guidelines, Circulars, Devotion Rosters
                        &amp; Handbooks
                      </p>
                    </div>
                  </div>
                  <div className="fr-cat-course-right">
                    <span className="fr-cat-summary-pill">
                      {
                        miscCategoryRows.filter((r) => r.docs.length > 0)
                          .length
                      }
                      /{miscCategoryRows.length} Categories
                    </span>
                  </div>
                </div>

                <div className="fr-cat-subgroups-stack">
                  <div className="fr-cat-subgroup-box accent-purple">
                    <div className="fr-cat-subgroup-header">
                      <div className="fr-cat-subgroup-title-line">
                        <span className="fr-cat-group-tag accent-purple">
                          MISC
                        </span>
                        <strong className="fr-cat-group-name">
                          General &amp; Administrative Categories
                        </strong>
                      </div>
                      <span className="fr-cat-group-count">
                        {miscCategoryRows.length}{' '}
                        {miscCategoryRows.length === 1
                          ? 'Category'
                          : 'Categories'}
                      </span>
                    </div>

                    <div className="fr-cat-strips-list">
                      {miscCategoryRows.map((row, rowIdx) => (
                        <ResourceCategoryCard
                          key={row.key}
                          rowKey={row.key}
                          rowIdx={rowIdx}
                          title={row.categoryName}
                          pillLabel={row.tag}
                          emptyStatusText="No files yet"
                          docs={row.docs}
                          targetMeta={{
                            scenario: 'MISCELLANEOUS',
                            targetMiscCat: row.categoryName,
                          }}
                          isExpanded={Boolean(expandedSubjectKeys[row.key])}
                          onToggleExpand={toggleRowExpand}
                          uploadingRowKey={uploadingRowKey}
                          deletingDocId={deletingDocId}
                          bulkDeleting={bulkDeleting}
                          rowWarning={rowWarnings[row.key] || ''}
                          onFileUpload={handleCardFileUpload}
                          onDeleteDoc={deleteDocument}
                          onDeleteMultipleDocs={deleteMultipleDocuments}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {courseGroupedSections.length === 0 &&
              miscCategoryRows.length === 0 && (
                <div className="fr-empty-box">
                  No subjects or categories match the selected filters. Click{' '}
                  <strong>Reset Filters</strong> to view all resources.
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
}