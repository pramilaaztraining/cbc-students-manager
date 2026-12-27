/**
 * ============================================================================
 * @file FacultyResourcesScreen.jsx
 * @description Course Study Materials & Miscellaneous File Hub:
 *              - Deduplicates courses by normalized course code AND merges
 *                duplicate year/semester sections so headers never repeat
 *              - Keeps course, Year/Semester sections, and subjects in one
 *                bracketed hierarchy matching the reference strip layout
 *              - Single-row filtering via ResourceFilterBar
 *              - Full-width subject strip rows via ResourceCategoryCard
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  normalizeSubjectCompareKey,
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
    courses = [],
    sections = [],
    loading: loadingCurriculum,
    getStructuredSectionsForCourse,
  } = useCurriculum() || {};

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
    fetchBinaryBlob,
  } = useFacultyResourceActions({
    isFacultyAllowed,
    initialStudents: rows,
    authorizedApiFetch,
  });

  const [expandedSubjectKeys, setExpandedSubjectKeys] = useState({});

  const [filterScenario, setFilterScenario] = useState('ALL');
  const [filterCourse, setFilterCourse] = useState('ALL');
  const [filterYearSem, setFilterYearSem] = useState('ALL');
  const [filterUploadStatus, setFilterUploadStatus] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');

  const uniqueCourses = useMemo(() => {
    const seen = new Set();
    return (Array.isArray(courses) ? courses : []).filter((c) => {
      const code =
        getCourseCodeFromRecord(c) || c?.course_key || c?.code || '';
      const norm = normalizeCourseKey(code);
      if (!norm || seen.has(norm)) return false;
      seen.add(norm);
      return true;
    });
  }, [courses]);

  const availableYearSemFilters = useMemo(() => {
    const targetSections =
      !filterCourse || filterCourse === 'ALL'
        ? Array.isArray(sections)
          ? sections
          : []
        : typeof getStructuredSectionsForCourse === 'function'
          ? getStructuredSectionsForCourse(filterCourse)
          : [];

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

  useEffect(() => {
    if (filterYearSem === 'ALL') return;
    const stillValid = availableYearSemFilters.some(
      (opt) => opt.value === filterYearSem
    );
    if (!stillValid) setFilterYearSem('ALL');
  }, [availableYearSemFilters, filterYearSem]);

  const courseGroupedSections = useMemo(() => {
    if (filterScenario === 'MISCELLANEOUS' || uniqueCourses.length === 0) {
      return [];
    }

    const targetCourses =
      !filterCourse || filterCourse === 'ALL'
        ? uniqueCourses
        : uniqueCourses.filter(
            (c) =>
              normalizeCourseKey(
                getCourseCodeFromRecord(c) || c?.course_key || c?.code || ''
              ) === normalizeCourseKey(filterCourse)
          );

    const q = searchKeyword.trim().toLowerCase();

    return targetCourses
      .map((courseObj, courseIdx) => {
        const courseCode = String(
          getCourseCodeFromRecord(courseObj) ||
            courseObj?.course_key ||
            courseObj?.code ||
            ''
        ).trim();
        const courseKey = normalizeCourseKey(courseCode);
        const uniqueCourseId = `${courseKey || 'course'}_${courseIdx}`;
        const allCourseSections =
          typeof getStructuredSectionsForCourse === 'function'
            ? getStructuredSectionsForCourse(courseCode)
            : [];

        const filteredSections =
          !filterYearSem || filterYearSem === 'ALL'
            ? allCourseSections
            : allCourseSections.filter((secRow) => {
                const secKeyNorm = normalizeSectionFilterKey(
                  secRow.section_key || secRow.badge_code || secRow.label
                );
                return secKeyNorm === filterYearSem;
              });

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
                  `${d.title || ''} ${d.original_filename || ''} ${d.description || ''}`
              )
              .join(' ')
              .toLowerCase();
            return rowHay.includes(q) || docsHay.includes(q);
          }
          return true;
        };

        const seenSubjectNames = new Set();
        const subGroups = Array.from(mergedSectionMap.values())
          .map((secRow, idx) => {
            const secCode =
              secRow.badge_code ||
              secRow.code ||
              secRow.section_key ||
              `SEM_${idx + 1}`;
            const subGroupKey = `${uniqueCourseId}_${secRow.normSecKey}`;

            const rowsList = (secRow.subjects || [])
              .filter((sub) => {
                const norm = normalizeSubjectCompareKey(sub.subject_name);
                if (!norm || seenSubjectNames.has(norm)) return false;
                seenSubjectNames.add(norm);
                return true;
              })
              .map((sub) => {
                const rawName = String(sub.subject_name || '').trim();
                const normSubjectName = normalizeSubjectCompareKey(rawName);
                const fullYearSem = formatYearSemesterLabel(sub);
                const normRowSem = normalizeSectionFilterKey(fullYearSem);

                const matchedDocs = courseDocs.filter((doc) => {
                  const info = classifyDocumentScenario(doc);
                  if (
                    normalizeSubjectCompareKey(info.subjectLabel) !==
                    normSubjectName
                  ) {
                    return false;
                  }
                  const docSemNorm = normalizeSectionFilterKey(
                    doc.year_semester
                  );
                  if (
                    docSemNorm &&
                    docSemNorm !== 'generalallsemesters' &&
                    normRowSem &&
                    docSemNorm !== normRowSem
                  ) {
                    return false;
                  }
                  return true;
                });

                return {
                  key: `${subGroupKey}_${normSubjectName.replace(/\s+/g, '_')}`,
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
          courseTitle:
            courseObj.title || courseObj.course_name || `${courseCode} Subjects`,
          courseSubtitle: courseObj.telugu_title || courseObj.subtitle || '',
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
        d.course &&
        d.course !== 'ALL' &&
        normalizeCourseKey(d.course) !== normalizeCourseKey(filterCourse)
      ) {
        return false;
      }
      return true;
    });

    const rowMap = new Map();
    MISC_CATEGORIES.forEach((cat) => {
      const normalizedCatKey = normalizeSubjectCompareKey(cat.key);
      rowMap.set(normalizedCatKey, {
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
      const normalizedCatKey = normalizeSubjectCompareKey(catName);
      if (!rowMap.has(normalizedCatKey)) {
        rowMap.set(normalizedCatKey, {
          key: `MISC_${normalizedCatKey.replace(/[^a-z0-9]+/g, '_')}`,
          categoryName: catName,
          code: 'MISC',
          tag: 'General',
          docs: [],
        });
      }
      rowMap.get(normalizedCatKey).docs.push(doc);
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
              `${d.title || ''} ${d.original_filename || ''} ${d.description || ''}`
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

  const toggleRowExpand = useCallback((rowKey) => {
    setExpandedSubjectKeys((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }));
  }, []);

  const handleCardFileUpload = useCallback(
    (files, rowKey, targetMeta, inputEl) => {
      uploadMultipleFilesForRow(
        files,
        rowKey,
        targetMeta,
        (key) => setExpandedSubjectKeys((prev) => ({ ...prev, [key]: true })),
        inputEl
      );
    },
    [uploadMultipleFilesForRow]
  );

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
      <div className="fr-unified-card">
        <div className="fr-unified-card-header">
          <div className="fr-unified-header-left">
            <h2>Course Study Materials &amp; Miscellaneous Files</h2>
            <p className="subtitle">
              Courses, Year/Semester categories, and subjects are grouped under
              one roof from PostgreSQL. Max {MAX_FILE_SIZE_MB} MB per file.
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
                  <div className="fr-cat-course-inner">
                    <div className="fr-cat-course-header">
                      <div className="fr-cat-course-header-left">
                        <span className="fr-cat-dark-badge">{sec.course}</span>
                        <div>
                          <h4 className="fr-cat-course-title">
                            {sec.courseTitle} — All Subjects
                          </h4>
                          <p className="fr-cat-course-sub">
                            {sec.totalSubjects} Core Foundation Subjects
                            {sec.courseSubtitle ? ` • ${sec.courseSubtitle}` : ''}
                          </p>
                        </div>
                      </div>

                      <span className="fr-cat-summary-pill">
                        {sec.uploadedSubjectsCount}/{sec.totalSubjects} Uploaded
                        <progress
                          className="fr-course-progress"
                          max="100"
                          value={progressPct}
                          aria-label={`${sec.course} completion ${progressPct}%`}
                        />
                      </span>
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
                            <span className="fr-cat-group-count">
                              {grp.rows.length}{' '}
                              {grp.rows.length === 1 ? 'Subject' : 'Subjects'}
                            </span>
                          </div>

                          <div className="fr-cat-strips-list">
                            {grp.rows.map((row, rowIdx) => (
                              <ResourceCategoryCard
                                key={row.key}
                                rowKey={row.key}
                                rowIdx={rowIdx}
                                title={row.subjectName.toUpperCase()}
                                pillLabel={`${grp.code} • ${row.docs.length}`}
                                emptyStatusText="No files yet • Drop or upload"
                                docs={row.docs}
                                targetMeta={{
                                  scenario: 'COURSE_SUBJECT',
                                  targetCourse: sec.course,
                                  targetSubject: row.subjectName,
                                  targetSem: row.fullYearSem,
                                }}
                                isExpanded={Boolean(
                                  expandedSubjectKeys[row.key]
                                )}
                                onToggleExpand={toggleRowExpand}
                                uploadingRowKey={uploadingRowKey}
                                deletingDocId={deletingDocId}
                                bulkDeleting={bulkDeleting}
                                rowWarning={rowWarnings[row.key] || ''}
                                onFileUpload={handleCardFileUpload}
                                onDeleteDoc={deleteDocument}
                                onDeleteMultipleDocs={deleteMultipleDocuments}
                                onFetchBlob={fetchBinaryBlob}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            {miscCategoryRows.length > 0 && (
              <div className="fr-cat-course-block">
                <div className="fr-cat-course-inner">
                  <div className="fr-cat-course-header">
                    <div className="fr-cat-course-header-left">
                      <span className="fr-cat-dark-badge is-misc">MISC</span>
                      <div>
                        <h4 className="fr-cat-course-title">
                          Miscellaneous &amp; General Files
                        </h4>
                        <p className="fr-cat-course-sub">
                          {miscCategoryRows.length} General Categories •
                          Timetables, Exam Guidelines, Circulars, Rosters &amp;
                          Handbooks
                        </p>
                      </div>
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
                          {miscCategoryRows.length} Categories
                        </span>
                      </div>

                      <div className="fr-cat-strips-list">
                        {miscCategoryRows.map((row, rowIdx) => (
                          <ResourceCategoryCard
                            key={row.key}
                            rowKey={row.key}
                            rowIdx={rowIdx}
                            title={row.categoryName.toUpperCase()}
                            pillLabel={`${row.tag} • ${row.docs.length}`}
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
                            onFetchBlob={fetchBinaryBlob}
                          />
                        ))}
                      </div>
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